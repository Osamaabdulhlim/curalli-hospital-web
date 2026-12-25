import {
  DeleteResult,
  InsertResult,
  NodeSnapshot,
  QuerySearchResult,
  SerializedDoctor,
  TraversalResult,
} from './types';

/**
 * Mirrors Java class curalli.Doctor
 */
export class Doctor {
  public readonly id: number;
  public name: string;
  public specialty: string;
  public phone: string;
  public room: string;
  public readonly createdAt: string;

  constructor(
    id: number,
    name: string,
    specialty: string,
    phone: string,
    room: string,
    createdAt: string = new Date().toISOString()
  ) {
    this.id = id;
    this.name = name;
    this.specialty = specialty;
    this.phone = phone;
    this.room = room;
    this.createdAt = createdAt;
  }

  public serialize(): SerializedDoctor {
    return {
      id: this.id,
      name: this.name,
      specialty: this.specialty,
      phone: this.phone,
      room: this.room,
      createdAt: this.createdAt,
    };
  }
}

/**
 * Mirrors Java class curalli.DNode
 * Singly Linked List node holding a Doctor payload and next pointer.
 */
export class DNode {
  public data: Doctor;
  public next: DNode | null;

  constructor(data: Doctor, next: DNode | null = null) {
    this.data = data;
    this.next = next;
  }
}

/**
 * Mirrors Java class curalli.DoctorsList
 * Pure Singly Linked List (strictly pointer-based via head -> next -> null).
 */
export class DoctorsList {
  public head: DNode | null = null;
  private _size = 0;

  public get size(): number {
    return this._size;
  }

  public isEmpty(): boolean {
    return this.head === null;
  }

  /**
   * Inserts a new doctor at the tail of the singly linked list.
   */
  public insert(doctor: Doctor): InsertResult {
    const newNode = new DNode(doctor, null);
    const visitedIds: number[] = [];

    if (this.head === null) {
      this.head = newNode;
      this._size += 1;
      return {
        steps: 1,
        position: 0,
        visitedIds: [doctor.id],
        insertedAfterId: null,
        nextId: null,
        complexity: 'O(1)',
      };
    }

    let current: DNode = this.head;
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
   * Linear search by Doctor ID, tracking exact traversal steps.
   */
  public searchById(id: number): TraversalResult<Doctor> {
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
   * Live search across the linked list by ID, name, specialty, room, or phone.
   */
  public searchByQuery(rawQuery: string): QuerySearchResult<Doctor> {
    const query = rawQuery.trim().toLowerCase();
    const matches: Doctor[] = [];
    const matchedIds: number[] = [];
    const visitedIds: number[] = [];
    let current = this.head;
    let steps = 0;

    while (current !== null) {
      steps += 1;
      const d = current.data;
      visitedIds.push(d.id);
      const idStr = String(d.id);
      const prefixedId = `d-${d.id}`.toLowerCase();
      if (
        !query ||
        idStr.includes(query) ||
        prefixedId.includes(query) ||
        d.name.toLowerCase().includes(query) ||
        d.specialty.toLowerCase().includes(query) ||
        d.room.toLowerCase().includes(query) ||
        d.phone.toLowerCase().includes(query)
      ) {
        matches.push(d);
        matchedIds.push(d.id);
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
   * Deletes the doctor node matching the given ID by relinking pointers.
   */
  public deleteById(id: number): DeleteResult<Doctor> {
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

    let prev: DNode = this.head;
    let current: DNode | null = this.head.next;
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

  public displayAll(): Doctor[] {
    const items: Doctor[] = [];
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
  public toArray(): SerializedDoctor[] {
    const items: SerializedDoctor[] = [];
    let current = this.head;
    while (current !== null) {
      items.push(current.data.serialize());
      current = current.next;
    }
    return items;
  }

  public toNodesArray(): NodeSnapshot<Doctor>[] {
    const nodes: NodeSnapshot<Doctor>[] = [];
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
