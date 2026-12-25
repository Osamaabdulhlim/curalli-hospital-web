import {
  DeleteResult,
  InsertResult,
  NodeSnapshot,
  PriorityLevel,
  SerializedCheckup,
} from './types';

/**
 * Mirrors Java class curalli.Checkup
 */
export class Checkup {
  public readonly id: number;
  public readonly patientId: number;
  public patientName: string;
  public readonly doctorId: number;
  public doctorName: string;
  public doctorSpecialty: string;
  public priority: PriorityLevel;
  public complaint: string;
  public readonly createdAt: string;

  constructor(
    id: number,
    patientId: number,
    patientName: string,
    doctorId: number,
    doctorName: string,
    doctorSpecialty: string,
    priority: PriorityLevel,
    complaint: string,
    createdAt: string = new Date().toISOString()
  ) {
    this.id = id;
    this.patientId = patientId;
    this.patientName = patientName;
    this.doctorId = doctorId;
    this.doctorName = doctorName;
    this.doctorSpecialty = doctorSpecialty;
    this.priority = priority;
    this.complaint = complaint;
    this.createdAt = createdAt;
  }

  public serialize(): SerializedCheckup {
    return {
      id: this.id,
      patientId: this.patientId,
      patientName: this.patientName,
      doctorId: this.doctorId,
      doctorName: this.doctorName,
      doctorSpecialty: this.doctorSpecialty,
      priority: this.priority,
      complaint: this.complaint,
      createdAt: this.createdAt,
    };
  }
}

/**
 * Mirrors Java class curalli.CNode
 * Sorted Singly Linked List node for Priority Queue.
 */
export class CNode {
  public data: Checkup;
  public next: CNode | null;

  constructor(data: Checkup, next: CNode | null = null) {
    this.data = data;
    this.next = next;
  }
}

/**
 * Mirrors Java class curalli.CheckupList
 * Priority Queue implemented as a sorted Singly Linked List:
 * - Priority 1 (Critical) < Priority 2 (Urgent) < Priority 3 (Normal)
 * - Strictly preserves FIFO order for equal priority levels (uses `<=` during traversal).
 * - peekHead() and dequeueHead() execute in constant O(1) time.
 */
export class CheckupList {
  public head: CNode | null = null;
  private _size = 0;

  public get size(): number {
    return this._size;
  }

  public isEmpty(): boolean {
    return this.head === null;
  }

  /**
   * Priority Enqueue: inserts node into its sorted position while keeping
   * FIFO stability among appointments sharing the same priority value.
   */
  public enqueue(checkup: Checkup): InsertResult {
    const newNode = new CNode(checkup, null);
    const visitedIds: number[] = [];

    // Empty list or strictly higher priority (lower numeric value) than current HEAD
    if (this.head === null || checkup.priority < this.head.data.priority) {
      const nextId = this.head ? this.head.data.id : null;
      if (this.head) {
        visitedIds.push(this.head.data.id);
      } else {
        visitedIds.push(checkup.id);
      }
      newNode.next = this.head;
      this.head = newNode;
      this._size += 1;

      return {
        steps: 1,
        position: 0,
        visitedIds,
        insertedAfterId: null,
        nextId,
        complexity: 'O(1)',
      };
    }

    let current: CNode = this.head;
    let steps = 1;
    let position = 1;
    visitedIds.push(current.data.id);

    // Using <= preserves FIFO ordering for equal priority items!
    while (current.next !== null && current.next.data.priority <= checkup.priority) {
      current = current.next;
      steps += 1;
      position += 1;
      visitedIds.push(current.data.id);
    }

    const nextId = current.next ? current.next.data.id : null;
    newNode.next = current.next;
    current.next = newNode;
    this._size += 1;

    return {
      steps,
      position,
      visitedIds,
      insertedAfterId: current.data.id,
      nextId,
      complexity: 'O(n)',
    };
  }

  /**
   * Peek HEAD in O(1) without modifying the linked list.
   */
  public peekHead(): { item: Checkup | null; steps: number; complexity: string } {
    return {
      item: this.head ? this.head.data : null,
      steps: 1,
      complexity: 'O(1)',
    };
  }

  /**
   * Dequeue HEAD in O(1) by advancing head = head.next.
   */
  public dequeueHead(): {
    item: Checkup | null;
    steps: number;
    newHeadId: number | null;
    complexity: string;
  } {
    if (this.head === null) {
      return { item: null, steps: 1, newHeadId: null, complexity: 'O(1)' };
    }

    const item = this.head.data;
    this.head = this.head.next;
    this._size -= 1;

    return {
      item,
      steps: 1,
      newHeadId: this.head ? this.head.data.id : null,
      complexity: 'O(1)',
    };
  }

  /**
   * Cancels and unlinks a checkup node by its ID.
   */
  public cancelById(id: number): DeleteResult<Checkup> {
    if (this.head === null) {
      return {
        deleted: null,
        steps: 1,
        visitedIds: [],
        previousId: null,
        nextId: null,
        complexity: 'O(1)',
      };
    }

    const visitedIds: number[] = [this.head.data.id];

    if (this.head.data.id === id) {
      const deleted = this.head.data;
      const nextId = this.head.next ? this.head.next.data.id : null;
      this.head = this.head.next;
      this._size -= 1;
      return {
        deleted,
        steps: 1,
        visitedIds,
        previousId: null,
        nextId,
        complexity: 'O(1)',
      };
    }

    let prev: CNode = this.head;
    let current: CNode | null = this.head.next;
    let steps = 1;

    while (current !== null) {
      steps += 1;
      visitedIds.push(current.data.id);
      if (current.data.id === id) {
        const deleted = current.data;
        const nextId = current.next ? current.next.data.id : null;
        prev.next = current.next;
        this._size -= 1;
        return {
          deleted,
          steps,
          visitedIds,
          previousId: prev.data.id,
          nextId,
          complexity: 'O(n)',
        };
      }
      prev = current;
      current = current.next;
    }

    return {
      deleted: null,
      steps,
      visitedIds,
      previousId: null,
      nextId: null,
      complexity: 'O(n)',
    };
  }

  public displayAll(): Checkup[] {
    const items: Checkup[] = [];
    let current = this.head;
    while (current !== null) {
      items.push(current.data);
      current = current.next;
    }
    return items;
  }

  /**
   * Safely walks the sorted priority queue (head -> next -> null) and produces
   * a plain JSON-serializable array preserving exact priority + FIFO order.
   */
  public toArray(): SerializedCheckup[] {
    const items: SerializedCheckup[] = [];
    let current = this.head;
    while (current !== null) {
      items.push(current.data.serialize());
      current = current.next;
    }
    return items;
  }

  public toNodesArray(): NodeSnapshot<Checkup>[] {
    const nodes: NodeSnapshot<Checkup>[] = [];
    let current = this.head;
    while (current !== null) {
      nodes.push({
        id: current.data.id,
        data: current.data,
        nextId: current.next ? current.next.data.id : null,
      });
      current = current.next;
    }
    return nodes;
  }

  public countByPatientId(patientId: number): number {
    let count = 0;
    let current = this.head;
    while (current !== null) {
      if (current.data.patientId === patientId) count += 1;
      current = current.next;
    }
    return count;
  }

  public countByDoctorId(doctorId: number): number {
    let count = 0;
    let current = this.head;
    while (current !== null) {
      if (current.data.doctorId === doctorId) count += 1;
      current = current.next;
    }
    return count;
  }

  public clear(): void {
    this.head = null;
    this._size = 0;
  }
}
