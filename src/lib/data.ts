import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from '@/src/lib/firebase';
import { DEFAULT_GENERIC_CATEGORIES, APP_INFO } from '@/src/lib/constants';
import { analyzeSafetySignals, generateDocId, generateTicketId } from '@/src/lib/domain';
import type {
  AppConfig,
  AppNotification,
  AttachmentMetadata,
  AuditLog,
  CampusLocation,
  Category,
  Complaint,
  ComplaintEvent,
  ComplaintMessage,
  ComplaintPriority,
  ComplaintStatus,
  ComplaintVisibility,
  Department,
  OperationalSummary,
  RoleRequest,
  UserProfile,
  UserRoleDoc,
  UserRoleName,
} from '@/src/types/domain';

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
}

export async function uploadComplaintFiles(
  complaintId: string,
  uploaderUid: string,
  files: File[],
  kind: 'evidence' | 'resolution',
): Promise<AttachmentMetadata[]> {
  const uploaded: AttachmentMetadata[] = [];
  try {
    for (const file of files) {
      const safeName = `${Date.now()}_${sanitizeFileName(file.name)}`;
      const storagePath = `complaints/${complaintId}/${kind}/${uploaderUid}/${safeName}`;
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, file, { contentType: file.type });
      const url = await getDownloadURL(storageRef);
      uploaded.push({
        path: storagePath,
        url,
        name: file.name.slice(0, 160),
        contentType: file.type as AttachmentMetadata['contentType'],
        size: file.size,
        kind,
      });
    }
    return uploaded;
  } catch (err) {
    // Clean up orphaned uploads on partial failure
    await cleanupUploadedFiles(uploaded);
    throw err;
  }
}

export async function cleanupUploadedFiles(files: AttachmentMetadata[]): Promise<void> {
  await Promise.allSettled(files.map((item) => deleteObject(ref(storage, item.path))));
}

export async function createComplaintReport(params: {
  uid: string;
  reporterRole: UserRoleName;
  categoryId: string;
  title: string;
  description: string;
  locationText: string;
  locationId?: string | null;
  priority: ComplaintPriority;
  visibility: ComplaintVisibility;
  files: File[];
}): Promise<{ id: string; ticketId: string }> {
  const complaintId = generateDocId('cmp');
  const eventId = generateDocId('evt');
  const notifId = generateDocId('ntf');
  const ticketId = generateTicketId();
  const safety = analyzeSafetySignals(params.title, params.description);

  let uploadedAttachments: AttachmentMetadata[] = [];
  if (params.files.length > 0) {
    uploadedAttachments = await uploadComplaintFiles(complaintId, params.uid, params.files, 'evidence');
  }

  const batch = writeBatch(db);
  const complaintRef = doc(db, 'complaints', complaintId);
  const eventRef = doc(db, 'complaintEvents', eventId);
  const notifRef = doc(db, 'notifications', notifId);

  const complaintPayload: Record<string, unknown> = {
    ticketId,
    createdBy: params.uid,
    reporterRole: params.reporterRole,
    categoryId: params.categoryId,
    title: params.title.trim(),
    description: params.description.trim(),
    locationText: params.locationText.trim(),
    priority: params.priority,
    status: 'submitted' as ComplaintStatus,
    visibility: params.visibility,
    publicApproved: false,
    safetyFlagged: safety.flagged,
    relatedComplaintIds: [],
    attachments: uploadedAttachments,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.locationId) {
    complaintPayload.locationId = params.locationId;
  }

  batch.set(complaintRef, complaintPayload);

  batch.set(eventRef, {
    complaintId,
    actorUid: params.uid,
    actorRole: params.reporterRole,
    eventType: 'created',
    fromStatus: 'none',
    toStatus: 'submitted',
    note:
      params.visibility === 'restricted'
        ? 'Confidential grievance submitted.'
        : 'Campus issue report submitted.',
    createdAt: serverTimestamp(),
  });

  batch.set(notifRef, {
    recipientUid: params.uid,
    complaintId,
    ticketId,
    type: 'submitted',
    title: params.visibility === 'restricted' ? 'Confidential report logged' : 'Report submitted',
    message:
      params.visibility === 'restricted'
        ? `Ticket ${ticketId} has been recorded under restricted access.`
        : `Ticket ${ticketId} was submitted and is awaiting review.`,
    read: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { id: complaintId, ticketId };
  } catch (err) {
    if (uploadedAttachments.length > 0) {
      await cleanupUploadedFiles(uploadedAttachments);
    }
    handleFirestoreError(err, OperationType.WRITE, 'complaints');
  }
}

export async function fetchMyComplaints(
  uid: string,
  pageSize = 50,
  cursor?: QueryDocumentSnapshot | null,
): Promise<{ items: Complaint[]; lastDoc: QueryDocumentSnapshot | null }> {
  const path = 'complaints';
  try {
    const constraints = [
      where('createdBy', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(pageSize),
    ];
    const q = cursor
      ? query(collection(db, path), ...constraints, startAfter(cursor))
      : query(collection(db, path), ...constraints);
    const snap = await getDocs(q);
    return {
      items: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Complaint),
      lastDoc: snap.docs.length === pageSize ? snap.docs[snap.docs.length - 1] : null,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchOperationalComplaints(
  pageSize = 100,
  cursor?: QueryDocumentSnapshot | null,
): Promise<{ items: Complaint[]; lastDoc: QueryDocumentSnapshot | null }> {
  const path = 'complaints';
  try {
    const q = cursor
      ? query(
          collection(db, path),
          where('visibility', '==', 'operational'),
          orderBy('createdAt', 'desc'),
          startAfter(cursor),
          limit(pageSize),
        )
      : query(
          collection(db, path),
          where('visibility', '==', 'operational'),
          orderBy('createdAt', 'desc'),
          limit(pageSize),
        );
    const snap = await getDocs(q);
    return {
      items: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Complaint),
      lastDoc: snap.docs.length === pageSize ? snap.docs[snap.docs.length - 1] : null,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAssignedComplaints(
  uid: string,
  departmentId?: string | null,
): Promise<Complaint[]> {
  const path = 'complaints';
  try {
    const byAssignee = getDocs(
      query(
        collection(db, path),
        where('assignedToUid', '==', uid),
        where('visibility', '==', 'operational'),
        orderBy('createdAt', 'desc'),
        limit(100),
      ),
    );
    const promises = [byAssignee];
    if (departmentId) {
      promises.push(
        getDocs(
          query(
            collection(db, path),
            where('assignedDepartmentId', '==', departmentId),
            where('visibility', '==', 'operational'),
            orderBy('createdAt', 'desc'),
            limit(100),
          ),
        ),
      );
    }
    const snaps = await Promise.all(promises);
    const map = new Map<string, Complaint>();
    for (const snap of snaps) {
      for (const d of snap.docs) {
        map.set(d.id, { id: d.id, ...d.data() } as Complaint);
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchRestrictedGrievances(): Promise<Complaint[]> {
  const path = 'complaints';
  try {
    const snap = await getDocs(
      query(
        collection(db, path),
        where('visibility', '==', 'restricted'),
        orderBy('createdAt', 'desc'),
        limit(100),
      ),
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Complaint);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchOperationalSummaries(pageSize = 100): Promise<OperationalSummary[]> {
  const path = 'operationalSummaries';
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(pageSize)),
    );
    return snap.docs.map((d) => d.data() as OperationalSummary);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchComplaintById(complaintId: string): Promise<Complaint | null> {
  const path = `complaints/${complaintId}`;
  try {
    const snap = await getDoc(doc(db, 'complaints', complaintId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as Complaint;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchComplaintEvents(complaintId: string): Promise<ComplaintEvent[]> {
  const path = 'complaintEvents';
  try {
    const snap = await getDocs(
      query(
        collection(db, path),
        where('complaintId', '==', complaintId),
        orderBy('createdAt', 'asc'),
        limit(100),
      ),
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ComplaintEvent);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchComplaintMessages(complaintId: string): Promise<ComplaintMessage[]> {
  const path = 'complaintMessages';
  try {
    const snap = await getDocs(
      query(
        collection(db, path),
        where('complaintId', '==', complaintId),
        orderBy('createdAt', 'asc'),
        limit(150),
      ),
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ComplaintMessage);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function postComplaintMessage(params: {
  complaint: Complaint;
  senderUid: string;
  senderRole: UserRoleName;
  body: string;
  isClarificationRequest?: boolean;
}): Promise<void> {
  const messageId = generateDocId('msg');
  const batch = writeBatch(db);
  batch.set(doc(db, 'complaintMessages', messageId), {
    complaintId: params.complaint.id,
    senderUid: params.senderUid,
    senderRole: params.senderRole,
    body: params.body.trim(),
    isClarificationRequest: Boolean(params.isClarificationRequest),
    createdAt: serverTimestamp(),
  });

  if (params.isClarificationRequest) {
    batch.set(doc(db, 'complaintEvents', generateDocId('evt')), {
      complaintId: params.complaint.id,
      actorUid: params.senderUid,
      actorRole: params.senderRole,
      eventType: 'clarification_requested',
      fromStatus: params.complaint.status,
      toStatus: params.complaint.status,
      note: 'Clarification requested from the reporter.',
      createdAt: serverTimestamp(),
    });
  }

  // Notify the other party with minimal safe text
  const notifyUid =
    params.senderUid === params.complaint.createdBy
      ? params.complaint.assignedToUid
      : params.complaint.createdBy;
  if (notifyUid && notifyUid !== params.senderUid) {
    batch.set(doc(db, 'notifications', generateDocId('ntf')), {
      recipientUid: notifyUid,
      complaintId: params.complaint.id,
      ticketId: params.complaint.ticketId,
      type: params.isClarificationRequest ? 'clarification_requested' : 'status_changed',
      title: params.isClarificationRequest ? 'Clarification requested' : 'New message on ticket',
      message: `Ticket ${params.complaint.ticketId} has a new update.`,
      read: false,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'complaintMessages');
  }
}

export async function reporterConfirmResolution(
  complaint: Complaint,
  reporterUid: string,
  reporterRole: UserRoleName,
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'complaints', complaint.id), {
    status: 'closed',
    closedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'complaintEvents', generateDocId('evt')), {
    complaintId: complaint.id,
    actorUid: reporterUid,
    actorRole: reporterRole,
    eventType: 'reporter_confirmed',
    fromStatus: complaint.status,
    toStatus: 'closed',
    note: 'Reporter confirmed the issue is resolved and closed the ticket.',
    createdAt: serverTimestamp(),
  });
  if (complaint.assignedToUid && complaint.assignedToUid !== reporterUid) {
    batch.set(doc(db, 'notifications', generateDocId('ntf')), {
      recipientUid: complaint.assignedToUid,
      complaintId: complaint.id,
      ticketId: complaint.ticketId,
      type: 'verification',
      title: 'Resolution confirmed',
      message: `Ticket ${complaint.ticketId} was confirmed resolved by the reporter.`,
      read: false,
      createdAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `complaints/${complaint.id}`);
  }
}

export async function reporterReopenComplaint(
  complaint: Complaint,
  reporterUid: string,
  reporterRole: UserRoleName,
  reason: string,
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'complaints', complaint.id), {
    status: 'reopened',
    reopenReason: reason.trim(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'complaintEvents', generateDocId('evt')), {
    complaintId: complaint.id,
    actorUid: reporterUid,
    actorRole: reporterRole,
    eventType: 'reporter_reopened',
    fromStatus: complaint.status,
    toStatus: 'reopened',
    note: reason.trim(),
    createdAt: serverTimestamp(),
  });
  if (complaint.assignedToUid && complaint.assignedToUid !== reporterUid) {
    batch.set(doc(db, 'notifications', generateDocId('ntf')), {
      recipientUid: complaint.assignedToUid,
      complaintId: complaint.id,
      ticketId: complaint.ticketId,
      type: 'reopened',
      title: 'Issue reopened by reporter',
      message: `Ticket ${complaint.ticketId} was reopened for further follow-up.`,
      read: false,
      createdAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `complaints/${complaint.id}`);
  }
}

export async function updateComplaintByStaffOrAdmin(params: {
  complaint: Complaint;
  actorUid: string;
  actorRole: UserRoleName;
  updates: {
    status?: ComplaintStatus;
    priority?: ComplaintPriority;
    assignedDepartmentId?: string | null;
    assignedToUid?: string | null;
    dueAt?: Date | null;
    resolutionSummary?: string | null;
    rejectionReason?: string | null;
    publicApproved?: boolean;
    relatedComplaintIds?: string[];
  };
  note: string;
  eventType: ComplaintEvent['eventType'];
  resolutionFiles?: File[];
}): Promise<void> {
  const { complaint, actorUid, actorRole, updates, note, eventType } = params;
  const isAdmin = actorRole === 'admin';
  const isOfficer = actorRole === 'grievance_officer';
  const nextStatus = updates.status ?? complaint.status;

  let uploaded: AttachmentMetadata[] = [];
  if (params.resolutionFiles && params.resolutionFiles.length > 0) {
    uploaded = await uploadComplaintFiles(complaint.id, actorUid, params.resolutionFiles, 'resolution');
  }

  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.status !== undefined) {
    patch.status = updates.status;
    if (updates.status === 'resolved_pending_reporter') {
      patch.resolvedAt = serverTimestamp();
    }
    if (updates.status === 'closed') {
      patch.closedAt = serverTimestamp();
    }
  }
  if (updates.resolutionSummary !== undefined) {
    patch.resolutionSummary = updates.resolutionSummary?.trim() || null;
  }
  if (uploaded.length > 0) {
    patch.attachments = [...complaint.attachments, ...uploaded].slice(0, 6);
  }

  if (isAdmin && complaint.visibility === 'operational') {
    if (updates.priority !== undefined) patch.priority = updates.priority;
    if (updates.assignedDepartmentId !== undefined) {
      patch.assignedDepartmentId = updates.assignedDepartmentId || null;
    }
    if (updates.assignedToUid !== undefined) patch.assignedToUid = updates.assignedToUid || null;
    if (updates.dueAt !== undefined) {
      patch.dueAt = updates.dueAt ? Timestamp.fromDate(updates.dueAt) : null;
    }
    if (updates.rejectionReason !== undefined) {
      patch.rejectionReason = updates.rejectionReason?.trim() || null;
    }
    if (updates.publicApproved !== undefined) patch.publicApproved = updates.publicApproved;
    if (updates.relatedComplaintIds !== undefined) {
      patch.relatedComplaintIds = updates.relatedComplaintIds.slice(0, 10);
    }
  } else if (isOfficer && complaint.visibility === 'restricted') {
    if (updates.priority !== undefined) patch.priority = updates.priority;
    if (updates.assignedToUid !== undefined) patch.assignedToUid = updates.assignedToUid || null;
    if (updates.dueAt !== undefined) {
      patch.dueAt = updates.dueAt ? Timestamp.fromDate(updates.dueAt) : null;
    }
    if (updates.rejectionReason !== undefined) {
      patch.rejectionReason = updates.rejectionReason?.trim() || null;
    }
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'complaints', complaint.id), patch);

  batch.set(doc(db, 'complaintEvents', generateDocId('evt')), {
    complaintId: complaint.id,
    actorUid,
    actorRole,
    eventType,
    fromStatus: complaint.status,
    toStatus: nextStatus,
    note: note.trim(),
    createdAt: serverTimestamp(),
  });

  if (isAdmin || isOfficer) {
    batch.set(doc(db, 'auditLogs', generateDocId('aud')), {
      actorUid,
      actorRole,
      action: eventType,
      targetType: 'complaint',
      targetId: complaint.id,
      summary:
        complaint.visibility === 'restricted'
          ? `Restricted ticket ${complaint.ticketId}: ${eventType} (${complaint.status} -> ${nextStatus})`
          : `Ticket ${complaint.ticketId}: ${note.trim().slice(0, 200)}`,
      createdAt: serverTimestamp(),
    });
  }

  // Sync anonymized operational summary when admin explicitly approves public operational visibility
  if (isAdmin && complaint.visibility === 'operational') {
    const finalApproved =
      updates.publicApproved !== undefined ? updates.publicApproved : complaint.publicApproved;
    const summaryRef = doc(db, 'operationalSummaries', complaint.id);
    if (finalApproved) {
      batch.set(summaryRef, {
        complaintId: complaint.id,
        ticketId: complaint.ticketId,
        categoryId: complaint.categoryId,
        title: complaint.title,
        locationText: complaint.locationText,
        priority: updates.priority ?? complaint.priority,
        status: nextStatus,
        createdAt: complaint.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
        resolvedAt:
          nextStatus === 'resolved_pending_reporter' || nextStatus === 'closed'
            ? complaint.resolvedAt ?? serverTimestamp()
            : null,
      });
    } else if (updates.publicApproved === false) {
      batch.delete(summaryRef);
    }
  }

  // Minimal safe notification to reporter
  if (complaint.createdBy !== actorUid) {
    batch.set(doc(db, 'notifications', generateDocId('ntf')), {
      recipientUid: complaint.createdBy,
      complaintId: complaint.id,
      ticketId: complaint.ticketId,
      type:
        nextStatus === 'resolved_pending_reporter'
          ? 'resolved'
          : eventType === 'assigned'
            ? 'assigned'
            : 'status_changed',
      title:
        nextStatus === 'resolved_pending_reporter'
          ? 'Marked resolved — please confirm'
          : eventType === 'assigned'
            ? 'Ticket assigned'
            : 'Ticket status updated',
      message: `Ticket ${complaint.ticketId} was updated.`,
      read: false,
      createdAt: serverTimestamp(),
    });
  }

  // Notify newly assigned staff member
  if (
    updates.assignedToUid &&
    updates.assignedToUid !== complaint.assignedToUid &&
    updates.assignedToUid !== actorUid
  ) {
    batch.set(doc(db, 'notifications', generateDocId('ntf')), {
      recipientUid: updates.assignedToUid,
      complaintId: complaint.id,
      ticketId: complaint.ticketId,
      type: 'assigned',
      title: 'Ticket assigned to you',
      message: `Ticket ${complaint.ticketId} requires your review.`,
      read: false,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    if (uploaded.length > 0) await cleanupUploadedFiles(uploaded);
    handleFirestoreError(err, OperationType.UPDATE, `complaints/${complaint.id}`);
  }
}

export async function fetchCategories(): Promise<Category[]> {
  const path = 'categories';
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('sortOrder', 'asc'), limit(100)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Category);
  } catch {
    return [];
  }
}

export async function initializeGenericCategories(actorUid: string, actorRole: UserRoleName): Promise<void> {
  const batch = writeBatch(db);
  for (const cat of DEFAULT_GENERIC_CATEGORIES) {
    batch.set(doc(db, 'categories', cat.id), {
      name: cat.name,
      description: cat.description,
      active: true,
      sortOrder: cat.sortOrder,
      updatedAt: serverTimestamp(),
    });
  }
  batch.set(doc(db, 'auditLogs', generateDocId('aud')), {
    actorUid,
    actorRole,
    action: 'categories_initialized',
    targetType: 'categories',
    targetId: 'default_generic',
    summary: `Initialized ${DEFAULT_GENERIC_CATEGORIES.length} generic issue categories.`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'categories');
  }
}

export async function saveCategory(
  id: string,
  payload: { name: string; description: string; active: boolean; sortOrder: number },
  actorUid: string,
  actorRole: UserRoleName,
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'categories', id), {
    name: payload.name.trim(),
    description: payload.description.trim(),
    active: payload.active,
    sortOrder: payload.sortOrder,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'auditLogs', generateDocId('aud')), {
    actorUid,
    actorRole,
    action: 'category_saved',
    targetType: 'category',
    targetId: id,
    summary: `Saved category "${payload.name.trim()}" (${payload.active ? 'active' : 'disabled'}).`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `categories/${id}`);
  }
}

export async function fetchDepartments(): Promise<Department[]> {
  try {
    const snap = await getDocs(query(collection(db, 'departments'), orderBy('name', 'asc'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Department);
  } catch {
    return [];
  }
}

export async function createDepartment(
  name: string,
  description: string,
  actorUid: string,
  actorRole: UserRoleName,
): Promise<void> {
  const id = generateDocId('dept');
  const batch = writeBatch(db);
  batch.set(doc(db, 'departments', id), {
    name: name.trim(),
    description: description.trim(),
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'auditLogs', generateDocId('aud')), {
    actorUid,
    actorRole,
    action: 'department_created',
    targetType: 'department',
    targetId: id,
    summary: `Created department "${name.trim()}".`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `departments/${id}`);
  }
}

export async function toggleDepartmentActive(
  dept: Department,
  actorUid: string,
  actorRole: UserRoleName,
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'departments', dept.id), {
    active: !dept.active,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'auditLogs', generateDocId('aud')), {
    actorUid,
    actorRole,
    action: 'department_toggled',
    targetType: 'department',
    targetId: dept.id,
    summary: `Set department "${dept.name}" to ${!dept.active ? 'active' : 'inactive'}.`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `departments/${dept.id}`);
  }
}

export async function fetchCampusLocations(): Promise<CampusLocation[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'campusLocations'), orderBy('name', 'asc'), limit(200)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as CampusLocation);
  } catch {
    return [];
  }
}

export async function createCampusLocation(
  name: string,
  area: string,
  actorUid: string,
  actorRole: UserRoleName,
): Promise<void> {
  const id = generateDocId('loc');
  const batch = writeBatch(db);
  batch.set(doc(db, 'campusLocations', id), {
    name: name.trim(),
    area: area.trim(),
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'auditLogs', generateDocId('aud')), {
    actorUid,
    actorRole,
    action: 'location_created',
    targetType: 'campusLocation',
    targetId: id,
    summary: `Added verified campus location "${name.trim()}".`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `campusLocations/${id}`);
  }
}

export async function fetchAppConfig(): Promise<AppConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'appConfig'));
    if (!snap.exists()) return null;
    return snap.data() as AppConfig;
  } catch {
    return null;
  }
}

export async function saveAppConfig(
  config: Omit<AppConfig, 'updatedAt' | 'updatedBy'>,
  actorUid: string,
  actorRole: UserRoleName,
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'settings', 'appConfig'), {
    prototypeNoticeEnabled: config.prototypeNoticeEnabled,
    prototypeNoticeText: config.prototypeNoticeText.trim() || APP_INFO.defaultPrototypeNotice,
    allowedEmailDomains: config.allowedEmailDomains ?? [],
    ...(config.slaHoursLow ? { slaHoursLow: config.slaHoursLow } : {}),
    ...(config.slaHoursNormal ? { slaHoursNormal: config.slaHoursNormal } : {}),
    ...(config.slaHoursHigh ? { slaHoursHigh: config.slaHoursHigh } : {}),
    ...(config.slaHoursCritical ? { slaHoursCritical: config.slaHoursCritical } : {}),
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'auditLogs', generateDocId('aud')), {
    actorUid,
    actorRole,
    action: 'settings_updated',
    targetType: 'settings',
    targetId: 'appConfig',
    summary: 'Updated platform configuration and SLA policy.',
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/appConfig');
  }
}

export async function fetchNotifications(uid: string): Promise<AppNotification[]> {
  const path = 'notifications';
  try {
    const snap = await getDocs(
      query(
        collection(db, path),
        where('recipientUid', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(60),
      ),
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AppNotification);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function deleteNotification(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notifications', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `notifications/${id}`);
  }
}

export async function fetchAuditLogs(maxCount = 100): Promise<AuditLog[]> {
  const path = 'auditLogs';
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxCount)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AuditLog);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAllUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(200)));
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function fetchAllUserRoles(): Promise<UserRoleDoc[]> {
  try {
    const snap = await getDocs(query(collection(db, 'userRoles'), limit(200)));
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as UserRoleDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'userRoles');
  }
}

export async function fetchMyRoleRequest(uid: string): Promise<RoleRequest | null> {
  try {
    const snap = await getDoc(doc(db, 'roleRequests', uid));
    if (!snap.exists()) return null;
    return snap.data() as RoleRequest;
  } catch {
    return null;
  }
}

export async function submitRoleRequest(params: {
  uid: string;
  displayName: string;
  email: string;
  requestedRole: 'faculty' | 'staff';
  note: string;
}): Promise<void> {
  try {
    await setDoc(doc(db, 'roleRequests', params.uid), {
      uid: params.uid,
      displayName: params.displayName.trim(),
      email: params.email.trim(),
      requestedRole: params.requestedRole,
      note: params.note.trim(),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `roleRequests/${params.uid}`);
  }
}

export async function fetchAllRoleRequests(): Promise<RoleRequest[]> {
  try {
    const snap = await getDocs(query(collection(db, 'roleRequests'), limit(100)));
    return snap.docs.map((d) => d.data() as RoleRequest);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'roleRequests');
  }
}

export async function reviewRoleRequest(params: {
  request: RoleRequest;
  decision: 'approved' | 'rejected';
  adminUid: string;
  departmentId?: string | null;
}): Promise<void> {
  const { request, decision, adminUid, departmentId } = params;
  const batch = writeBatch(db);
  batch.update(doc(db, 'roleRequests', request.uid), {
    status: decision,
    reviewedBy: adminUid,
    updatedAt: serverTimestamp(),
  });
  if (decision === 'approved') {
    const roleRef = doc(db, 'userRoles', request.uid);
    const existing = await getDoc(roleRef);
    if (existing.exists()) {
      batch.update(roleRef, {
        role: request.requestedRole,
        approved: true,
        departmentId: departmentId || null,
        approvedBy: adminUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(roleRef, {
        role: request.requestedRole,
        approved: true,
        departmentId: departmentId || null,
        approvedBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }
  batch.set(doc(db, 'auditLogs', generateDocId('aud')), {
    actorUid: adminUid,
    actorRole: 'admin',
    action: 'role_request_reviewed',
    targetType: 'roleRequest',
    targetId: request.uid,
    summary: `${decision === 'approved' ? 'Approved' : 'Rejected'} ${request.requestedRole} request for ${request.displayName}.`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'roleRequests');
  }
}

export async function assignUserRole(params: {
  targetUid: string;
  role: UserRoleName;
  approved: boolean;
  departmentId?: string | null;
  adminUid: string;
}): Promise<void> {
  const roleRef = doc(db, 'userRoles', params.targetUid);
  const existing = await getDoc(roleRef);
  const batch = writeBatch(db);
  if (existing.exists()) {
    batch.update(roleRef, {
      role: params.role,
      approved: params.approved,
      departmentId: params.departmentId || null,
      approvedBy: params.adminUid,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(roleRef, {
      role: params.role,
      approved: params.approved,
      departmentId: params.departmentId || null,
      approvedBy: params.adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  batch.set(doc(db, 'auditLogs', generateDocId('aud')), {
    actorUid: params.adminUid,
    actorRole: 'admin',
    action: 'user_role_updated',
    targetType: 'userRole',
    targetId: params.targetUid,
    summary: `Assigned role "${params.role}" (approved=${String(params.approved)}).`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `userRoles/${params.targetUid}`);
  }
}
