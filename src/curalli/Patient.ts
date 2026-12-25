import {
  DeleteResult,
  Gender,
  InsertResult,
  NodeSnapshot,
  QuerySearchResult,
  SerializedPatient,
  TraversalResult,
} from './types';

/**
 * Mirrors Java class curalli.Patient
 */
export class Patient {
  public readonly id: number;
  public name: string;
  public age: number;
  public gender: Gender;
  public phone: string;
  public bloodType: string;
  public readonly createdAt: string;

  constructor(
    id: number,
    name: string,
    age: number,
    gender: Gender,
    phone: string,
    bloodType: string,
    createdAt: string = new Date().toISOString()
  ) {
    this.id = id;
    this.name = name;
    this.age = age;
    this.gender = gender;
    this.phone = phone;
    this.bloodType = bloodType;
    this.createdAt = createdAt;
  }

  public serialize(): SerializedPatient {
    return {
      id: this.id,
      name: this.name,
      age: this.age,
      gender: this.gender,
      phone: this.phone,
      bloodType: this.bloodType,
      createdAt: this.createdAt,
    };
  }
}

/**
 * Mirrors Java class curalli.PNode
 * Singly Linked List node holding a Patient payload and next pointer.
 */
export class PNode {
  public data: Patient;
  public next: PNode | null;

  constructor(data: Patient, next: PNode | null = null) {
    this.data = data;
    this.next = next;
  }
}

/**
 * Mirrors Java class curalli.PatientList
 * Pure Singly Linked List (strictly pointer-based via head -> next -> null).
 */
export class PatientList {
  public head: PNode | null = null;
  private _size = 0;

  public get size(): number {
    return this._size;
  }

  public isEmpty(): boolean {
    return this.head === null;
  }

  /**
   * Inserts a new patient at the tail of the singly linked list.
   * Time complexity: O(1) when empty, O(n) when traversing to tail.
   */
  public insert(patient: Patient): InsertResult {
    const newNode = new PNode(patient, null);
    const visitedIds: number[] = [];

    if (this.head === null) {
      this.head = newNode;
      this._size += 1;
      return {
        steps: 1,
        position: 0,
        visitedIds: [patient.id],
        insertedAfterId: null,
        nextId: null,
        complexity: 'O(1)',
      };
    }

    let current: PNode = this.head;
    let steps = 1;
    let position = 1;
    visitedIds.push(current.data.id);

    while (current.next !== null) {
      current = current.next;
      steps += 1;
      position += 1;
      visitedIds.push(current.data.id);
    }

    current.next = newNode;
    this._size += 1;

    return {
      steps,
      position,
      visitedIds,
      insertedAfterId: current.data.id,
      nextId: null,
      complexity: 'O(n)',
    };
  }

  /**
   * Linear search by Patient ID, tracking exact traversal steps.
   */
  public searchById(id: number): TraversalResult<Patient> {
    let current = this.head;
    let steps = 0;
    const visitedIds: number[] = [];

    while (current !== null) {
      steps += 1;
      visitedIds.push(current.data.id);
      if (current.data.id === id) {
        return {
          found: current.data,
          steps,
          visitedIds,
          complexity: steps === 1 ? 'O(1)' : 'O(n)',
        };
      }
      current = current.next;
    }

    return {
      found: null,
      steps: Math.max(steps, 1),
      visitedIds,
      complexity: 'O(n)',
    };
  }

  /**
   * Live search across the linked list by ID, name, phone, or blood type.
   */
  public searchByQuery(rawQuery: string): QuerySearchResult<Patient> {
    const query = rawQuery.trim().toLowerCase();
    const matches: Patient[] = [];
    const matchedIds: number[] = [];
    const visitedIds: number[] = [];
    let current = this.head;
    let steps = 0;

    while (current !== null) {
      steps += 1;
      const p = current.data;
      visitedIds.push(p.id);
      const idStr = String(p.id);
      const prefixedId = `p-${p.id}`.toLowerCase();
      if (
        !query ||
        idStr.includes(query) ||
        prefixedId.includes(query) ||
        p.name.toLowerCase().includes(query) ||
        p.phone.toLowerCase().includes(query) ||
        p.bloodType.toLowerCase().includes(query)
      ) {
        matches.push(p);
        matchedIds.push(p.id);
      }
      current = current.next;
    }

    return {
      matches,
      matchedIds,
      visitedIds,
      steps,
      complexity: 'O(n)',
    };
  }

  /**
   * Deletes the patient node matching the given ID by relinking pointers.
   */
  public deleteById(id: number): DeleteResult<Patient> {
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

    let prev: PNode = this.head;
    let current: PNode | null = this.head.next;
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

  /**
   * Traverses head -> next -> null and returns a read-only snapshot for UI display.
   */
  public displayAll(): Patient[] {
    const items: Patient[] = [];
    let current = this.head;
    while (current !== null) {
      items.push(current.data);
      current = current.next;
    }
    return items;
  }

  /**
   * Safely walks the linked list (head -> next -> null) and produces a plain
   * JSON-serializable array with zero circular or Node pointer references.
   */
  public toArray(): SerializedPatient[] {
    const items: SerializedPatient[] = [];
    let current = this.head;
    while (current !== null) {
      items.push(current.data.serialize());
      current = current.next;
    }
    return items;
  }

  /**
   * Produces explicit node snapshots including each node's `next` target ID.
   */
  public toNodesArray(): NodeSnapshot<Patient>[] {
    const nodes: NodeSnapshot<Patient>[] = [];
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

  public clear(): void {
    this.head = null;
    this._size = 0;
  }
}
