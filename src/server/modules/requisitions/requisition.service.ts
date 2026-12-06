import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import {
  approvalSteps,
  approvalWorkflows,
  budgets,
  requisitionItems,
  requisitions,
} from "@/server/db/schema";
import { ApprovalStatus, RequisitionStatus, Role } from "@/lib/contracts/enums";
import { multiplyMoney, roundMoney, sumMoney, toDecimal } from "@/lib/decimal";
import { AppError } from "@/server/http/response";
import { makeDocNumber, makeId } from "@/server/modules/shared/doc-number";
import { recordAudit } from "@/server/modules/audit/audit.service";
import { createNotification } from "@/server/modules/notifications/notification.service";
import { SessionUser } from "@/lib/contracts/api";

export interface RequisitionItemInput {
  productId?: string | null;
  description: string;
  quantity: number;
  unit?: string;
  estimatedUnitPrice: number;
}

export async function listRequisitions(tenantId: string) {
  const rows = await db
    .select()
    .from(requisitions)
    .where(eq(requisitions.tenantId, tenantId))
    .orderBy(desc(requisitions.createdAt));

  const items = await db
    .select()
    .from(requisitionItems)
    .where(eq(requisitionItems.tenantId, tenantId));

  const steps = await db
    .select()
    .from(approvalSteps)
    .where(
      and(
        eq(approvalSteps.tenantId, tenantId),
        eq(approvalSteps.entityType, "REQUISITION")
      )
    )
    .orderBy(asc(approvalSteps.stepOrder));

  return rows.map((pr) => ({
    ...pr,
    items: items.filter((i) => i.requisitionId === pr.id),
    approvalSteps: steps.filter((s) => s.entityId === pr.id),
  }));
}

export async function createRequisition(
  user: SessionUser,
  input: {
    title: string;
    justification?: string;
    departmentId: string;
    priority?: string;
    neededBy?: string;
    items: RequisitionItemInput[];
  }
) {
  if (!input.items.length) {
    throw new AppError(400, "EMPTY_ITEMS", "At least one line item is required");
  }

  const existing = await db
    .select({ id: requisitions.id })
    .from(requisitions)
    .where(eq(requisitions.tenantId, user.tenantId));

  const prId = makeId("pr");
  const prNumber = makeDocNumber("PR", existing.length + 1);

  const computedItems = input.items.map((item) => {
    const lineTotal = multiplyMoney(item.quantity, item.estimatedUnitPrice);
    return {
      id: makeId("pri"),
      tenantId: user.tenantId,
      requisitionId: prId,
      productId: item.productId ?? null,
      description: item.description,
      quantity: roundMoney(item.quantity),
      unit: item.unit || "EA",
      estimatedUnitPrice: roundMoney(item.estimatedUnitPrice),
      lineTotal,
    };
  });

  const totalAmount = sumMoney(computedItems.map((i) => i.lineTotal));

  await db.insert(requisitions).values({
    id: prId,
    tenantId: user.tenantId,
    prNumber,
    title: input.title,
    justification: input.justification ?? null,
    departmentId: input.departmentId,
    requesterId: user.id,
    priority: input.priority || "MEDIUM",
    neededBy: input.neededBy ?? null,
    status: RequisitionStatus.DRAFT,
    totalAmount,
  });

  await db.insert(requisitionItems).values(computedItems);

  await recordAudit({
    tenantId: user.tenantId,
    actorId: user.id,
    actorEmail: user.email,
    action: "REQUISITION_CREATED",
    entityType: "REQUISITION",
    entityId: prId,
    metadata: { prNumber, totalAmount },
  });

  return { id: prId, prNumber, totalAmount, status: RequisitionStatus.DRAFT, items: computedItems };
}

export async function submitRequisition(user: SessionUser, requisitionId: string) {
  const [pr] = await db
    .select()
    .from(requisitions)
    .where(
      and(
        eq(requisitions.tenantId, user.tenantId),
        eq(requisitions.id, requisitionId)
      )
    );

  if (!pr) {
    throw new AppError(404, "NOT_FOUND", "Requisition not found");
  }
  if (
    pr.status !== RequisitionStatus.DRAFT &&
    pr.status !== RequisitionStatus.REJECTED
  ) {
    throw new AppError(
      400,
      "INVALID_STATE",
      `Cannot submit requisition in ${pr.status} status`
    );
  }

  // Budget check
  const [deptBudget] = await db
    .select()
    .from(budgets)
    .where(
      and(
        eq(budgets.tenantId, user.tenantId),
        eq(budgets.departmentId, pr.departmentId)
      )
    );

  if (deptBudget) {
    const remaining = toDecimal(deptBudget.allocatedAmount)
      .minus(toDecimal(deptBudget.spentAmount))
      .minus(toDecimal(deptBudget.committedAmount));
    if (toDecimal(pr.totalAmount).gt(remaining)) {
      throw new AppError(
        400,
        "BUDGET_EXCEEDED",
        `Requisition total ($${pr.totalAmount}) exceeds remaining department budget ($${roundMoney(remaining)})`
      );
    }
  }

  // Resolve workflow roles based on amount
  const workflows = await db
    .select()
    .from(approvalWorkflows)
    .where(
      and(
        eq(approvalWorkflows.tenantId, user.tenantId),
        eq(approvalWorkflows.entityType, "REQUISITION"),
        eq(approvalWorkflows.isActive, true)
      )
    );

  const prTotal = toDecimal(pr.totalAmount);
  const matchingWf = workflows.find((wf) => {
    const minOk = prTotal.gte(toDecimal(wf.minAmount));
    const maxOk = wf.maxAmount ? prTotal.lte(toDecimal(wf.maxAmount)) : true;
    return minOk && maxOk;
  });

  const requiredRoles =
    matchingWf?.approverRoles?.length
      ? matchingWf.approverRoles
      : [Role.APPROVER];

  // Clear previous steps on resubmit
  await db
    .delete(approvalSteps)
    .where(
      and(
        eq(approvalSteps.tenantId, user.tenantId),
        eq(approvalSteps.entityType, "REQUISITION"),
        eq(approvalSteps.entityId, pr.id)
      )
    );

  const newSteps = requiredRoles.map((role, index) => ({
    id: makeId("step"),
    tenantId: user.tenantId,
    entityType: "REQUISITION",
    entityId: pr.id,
    stepOrder: index + 1,
    requiredRole: role,
    status: ApprovalStatus.PENDING,
  }));

  await db.insert(approvalSteps).values(newSteps);

  await db
    .update(requisitions)
    .set({ status: RequisitionStatus.IN_APPROVAL, updatedAt: new Date() })
    .where(eq(requisitions.id, pr.id));

  await createNotification({
    tenantId: user.tenantId,
    title: `Approval requested: ${pr.prNumber}`,
    body: `${pr.title} ($${pr.totalAmount}) submitted for ${requiredRoles.join(" → ")} review.`,
    category: "APPROVAL",
  });

  await recordAudit({
    tenantId: user.tenantId,
    actorId: user.id,
    actorEmail: user.email,
    action: "REQUISITION_SUBMITTED",
    entityType: "REQUISITION",
    entityId: pr.id,
    metadata: { prNumber: pr.prNumber, steps: requiredRoles },
  });

  return { id: pr.id, status: RequisitionStatus.IN_APPROVAL, steps: newSteps };
}

export async function decideApprovalStep(
  user: SessionUser,
  stepId: string,
  decision: "APPROVED" | "REJECTED",
  comment?: string
) {
  const [step] = await db
    .select()
    .from(approvalSteps)
    .where(
      and(
        eq(approvalSteps.tenantId, user.tenantId),
        eq(approvalSteps.id, stepId)
      )
    );

  if (!step) {
    throw new AppError(404, "NOT_FOUND", "Approval step not found");
  }
  if (step.status !== ApprovalStatus.PENDING) {
    throw new AppError(400, "ALREADY_DECIDED", "Approval step already processed");
  }

  const canAct =
    user.role === Role.SUPER_ADMIN ||
    user.role === Role.TENANT_ADMIN ||
    user.role === step.requiredRole;

  if (!canAct) {
    throw new AppError(
      403,
      "ROLE_MISMATCH",
      `Step requires ${step.requiredRole} role`
    );
  }

  await db
    .update(approvalSteps)
    .set({
      status: decision,
      decidedBy: user.id,
      comment: comment ?? null,
      decidedAt: new Date(),
    })
    .where(eq(approvalSteps.id, step.id));

  const allSteps = await db
    .select()
    .from(approvalSteps)
    .where(
      and(
        eq(approvalSteps.tenantId, user.tenantId),
        eq(approvalSteps.entityId, step.entityId)
      )
    )
    .orderBy(asc(approvalSteps.stepOrder));

  let entityStatus = RequisitionStatus.IN_APPROVAL;

  if (decision === "REJECTED") {
    entityStatus = RequisitionStatus.REJECTED;
  } else if (allSteps.every((s) => s.status === ApprovalStatus.APPROVED)) {
    entityStatus = RequisitionStatus.APPROVED;
    // Commit budget upon full PR approval
    const [pr] = await db
      .select()
      .from(requisitions)
      .where(eq(requisitions.id, step.entityId));
    if (pr) {
      const [deptBudget] = await db
        .select()
        .from(budgets)
        .where(
          and(
            eq(budgets.tenantId, user.tenantId),
            eq(budgets.departmentId, pr.departmentId)
          )
        );
      if (deptBudget) {
        const nextCommitted = roundMoney(
          toDecimal(deptBudget.committedAmount).plus(toDecimal(pr.totalAmount))
        );
        await db
          .update(budgets)
          .set({ committedAmount: nextCommitted })
          .where(eq(budgets.id, deptBudget.id));
      }
    }
  }

  await db
    .update(requisitions)
    .set({ status: entityStatus, updatedAt: new Date() })
    .where(eq(requisitions.id, step.entityId));

  await recordAudit({
    tenantId: user.tenantId,
    actorId: user.id,
    actorEmail: user.email,
    action: `APPROVAL_${decision}`,
    entityType: step.entityType,
    entityId: step.entityId,
    metadata: { stepId, comment, entityStatus },
  });

  return { stepId, decision, entityStatus };
}
