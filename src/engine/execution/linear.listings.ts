import { makeListing } from "./listing";

export const STACK_LISTING = makeListing({
  pseudocode: `
class Stack(capacity)
  items ← empty list                 // @init
  procedure push(x)
    if size = capacity then          // @push-check
      error "overflow"               // @overflow
    append x to items                // @push
  procedure pop()
    if size = 0 then                 // @pop-check
      error "underflow"              // @underflow
    return remove last item          // @pop
  procedure peek()
    if size = 0 then                 // @peek-check
      error "underflow"              // @peek-underflow
    return last item                 // @peek`,
  javascript: `
class Stack {
  constructor(capacity) {
    this.items = []; // @init
    this.capacity = capacity;
  }
  push(x) {
    if (this.items.length === this.capacity) { // @push-check
      throw new Error("overflow"); // @overflow
    }
    this.items.push(x); // @push
  }
  pop() {
    if (this.items.length === 0) { // @pop-check
      throw new Error("underflow"); // @underflow
    }
    return this.items.pop(); // @pop
  }
  peek() {
    if (this.items.length === 0) { // @peek-check
      throw new Error("underflow"); // @peek-underflow
    }
    return this.items[this.items.length - 1]; // @peek
  }
}`,
  python: `
class Stack:
    def __init__(self, capacity):
        self.items = []  # @init
        self.capacity = capacity

    def push(self, x):
        if len(self.items) == self.capacity:  # @push-check
            raise Exception("overflow")  # @overflow
        self.items.append(x)  # @push

    def pop(self):
        if len(self.items) == 0:  # @pop-check
            raise Exception("underflow")  # @underflow
        return self.items.pop()  # @pop

    def peek(self):
        if len(self.items) == 0:  # @peek-check
            raise Exception("underflow")  # @peek-underflow
        return self.items[-1]  # @peek`,
});

export const QUEUE_LISTING = makeListing({
  pseudocode: `
class Queue(capacity)
  front ← 0, rear ← −1               // @init
  procedure enqueue(x)
    if rear = capacity − 1 then      // @enqueue-check
      error "overflow"               // @overflow
    rear ← rear + 1
    items[rear] ← x                  // @enqueue
  procedure dequeue()
    if front > rear then             // @dequeue-check
      error "underflow"              // @underflow
    x ← items[front]                 // @dequeue
    front ← front + 1
    return x
  procedure peek()
    if front > rear then             // @peek-check
      error "underflow"              // @peek-underflow
    return items[front]              // @peek`,
  javascript: `
class Queue {
  constructor(capacity) {
    this.items = new Array(capacity);
    this.front = 0; // @init
    this.rear = -1;
    this.capacity = capacity;
  }
  enqueue(x) {
    if (this.rear === this.capacity - 1) { // @enqueue-check
      throw new Error("overflow"); // @overflow
    }
    this.items[++this.rear] = x; // @enqueue
  }
  dequeue() {
    if (this.front > this.rear) { // @dequeue-check
      throw new Error("underflow"); // @underflow
    }
    return this.items[this.front++]; // @dequeue
  }
  peek() {
    if (this.front > this.rear) { // @peek-check
      throw new Error("underflow"); // @peek-underflow
    }
    return this.items[this.front]; // @peek
  }
}`,
  python: `
class Queue:
    def __init__(self, capacity):
        self.items = [None] * capacity
        self.front = 0  # @init
        self.rear = -1
        self.capacity = capacity

    def enqueue(self, x):
        if self.rear == self.capacity - 1:  # @enqueue-check
            raise Exception("overflow")  # @overflow
        self.rear += 1
        self.items[self.rear] = x  # @enqueue

    def dequeue(self):
        if self.front > self.rear:  # @dequeue-check
            raise Exception("underflow")  # @underflow
        x = self.items[self.front]  # @dequeue
        self.front += 1
        return x

    def peek(self):
        if self.front > self.rear:  # @peek-check
            raise Exception("underflow")  # @peek-underflow
        return self.items[self.front]  # @peek`,
});

export const CIRCULAR_LISTING = makeListing({
  pseudocode: `
class CircularQueue(capacity)
  front ← 0, size ← 0                // @init
  procedure enqueue(x)
    if size = capacity then          // @enqueue-check
      error "overflow"               // @overflow
    rear ← (front + size) mod capacity
    items[rear] ← x                  // @enqueue
    size ← size + 1
  procedure dequeue()
    if size = 0 then                 // @dequeue-check
      error "underflow"              // @underflow
    x ← items[front]                 // @dequeue
    front ← (front + 1) mod capacity
    size ← size − 1
    return x
  procedure peek()
    if size = 0 then                 // @peek-check
      error "underflow"              // @peek-underflow
    return items[front]              // @peek`,
  javascript: `
class CircularQueue {
  constructor(capacity) {
    this.items = new Array(capacity);
    this.front = 0; // @init
    this.size = 0;
    this.capacity = capacity;
  }
  enqueue(x) {
    if (this.size === this.capacity) { // @enqueue-check
      throw new Error("overflow"); // @overflow
    }
    const rear = (this.front + this.size) % this.capacity;
    this.items[rear] = x; // @enqueue
    this.size++;
  }
  dequeue() {
    if (this.size === 0) { // @dequeue-check
      throw new Error("underflow"); // @underflow
    }
    const x = this.items[this.front]; // @dequeue
    this.front = (this.front + 1) % this.capacity;
    this.size--;
    return x;
  }
  peek() {
    if (this.size === 0) { // @peek-check
      throw new Error("underflow"); // @peek-underflow
    }
    return this.items[this.front]; // @peek
  }
}`,
  python: `
class CircularQueue:
    def __init__(self, capacity):
        self.items = [None] * capacity
        self.front = 0  # @init
        self.size = 0
        self.capacity = capacity

    def enqueue(self, x):
        if self.size == self.capacity:  # @enqueue-check
            raise Exception("overflow")  # @overflow
        rear = (self.front + self.size) % self.capacity
        self.items[rear] = x  # @enqueue
        self.size += 1

    def dequeue(self):
        if self.size == 0:  # @dequeue-check
            raise Exception("underflow")  # @underflow
        x = self.items[self.front]  # @dequeue
        self.front = (self.front + 1) % self.capacity
        self.size -= 1
        return x

    def peek(self):
        if self.size == 0:  # @peek-check
            raise Exception("underflow")  # @peek-underflow
        return self.items[self.front]  # @peek`,
});

export const LINKED_LIST_LISTING = makeListing({
  pseudocode: `
class LinkedList
  head ← null                        // @init
  procedure insertHead(v)
    node ← new Node(v)               // @ih-create
    node.next ← head                 // @ih-link
    head ← node                      // @ih-head
  procedure insertTail(v)
    node ← new Node(v)               // @it-create
    if head = null then head ← node and stop   // @it-empty
    cur ← head
    while cur.next ≠ null do cur ← cur.next    // @it-traverse
    cur.next ← node                  // @it-link
  procedure insertAt(i, v)
    if i < 0 or i > size then stop   // @ia-invalid
    if i = 0 then insertHead(v) and stop       // @ia-head
    prev ← node at position i − 1    // @ia-traverse
    node ← new Node(v)
    node.next ← prev.next            // @ia-link-new
    prev.next ← node                 // @ia-link-prev
  procedure delete(v)
    prev ← null, cur ← head
    while cur ≠ null do
      if cur.value = v then          // @del-compare
        if prev = null then head ← cur.next      // @del-head
        else prev.next ← cur.next                // @del-unlink
        return true
      prev ← cur, cur ← cur.next
    return false                     // @del-miss
  procedure search(v)
    for each node cur from head do
      if cur.value = v then return true          // @s-compare,s-found
    return false                     // @s-miss
  procedure reverse()
    prev ← null, cur ← head          // @rev-init
    while cur ≠ null do
      next ← cur.next                // @rev-save
      cur.next ← prev                // @rev-flip
      prev ← cur, cur ← next         // @rev-advance
    head ← prev                      // @rev-done`,
  javascript: `
class Node {
  constructor(value) {
    this.value = value;
    this.next = null;
  }
}

class LinkedList {
  constructor() {
    this.head = null; // @init
  }

  insertHead(value) {
    const node = new Node(value); // @ih-create
    node.next = this.head; // @ih-link
    this.head = node; // @ih-head
  }

  insertTail(value) {
    const node = new Node(value); // @it-create
    if (this.head === null) { // @it-empty
      this.head = node;
      return;
    }
    let cur = this.head;
    while (cur.next !== null) cur = cur.next; // @it-traverse
    cur.next = node; // @it-link
  }

  insertAt(index, value) {
    let size = 0;
    for (let c = this.head; c !== null; c = c.next) size++;
    if (index < 0 || index > size) return false; // @ia-invalid
    if (index === 0) { this.insertHead(value); return true; } // @ia-head
    let prev = this.head;
    for (let i = 0; i < index - 1; i++) prev = prev.next; // @ia-traverse
    const node = new Node(value);
    node.next = prev.next; // @ia-link-new
    prev.next = node; // @ia-link-prev
    return true;
  }

  delete(value) {
    let prev = null, cur = this.head;
    while (cur !== null) {
      if (cur.value === value) { // @del-compare
        if (prev === null) this.head = cur.next; // @del-head
        else prev.next = cur.next; // @del-unlink
        return true;
      }
      prev = cur;
      cur = cur.next;
    }
    return false; // @del-miss
  }

  search(value) {
    for (let cur = this.head; cur !== null; cur = cur.next) {
      if (cur.value === value) return true; // @s-compare,s-found
    }
    return false; // @s-miss
  }

  reverse() {
    let prev = null, cur = this.head; // @rev-init
    while (cur !== null) {
      const next = cur.next; // @rev-save
      cur.next = prev; // @rev-flip
      prev = cur; // @rev-advance
      cur = next;
    }
    this.head = prev; // @rev-done
  }
}`,
  python: `
class Node:
    def __init__(self, value):
        self.value = value
        self.next = None


class LinkedList:
    def __init__(self):
        self.head = None  # @init

    def insert_head(self, value):
        node = Node(value)  # @ih-create
        node.next = self.head  # @ih-link
        self.head = node  # @ih-head

    def insert_tail(self, value):
        node = Node(value)  # @it-create
        if self.head is None:  # @it-empty
            self.head = node
            return
        cur = self.head
        while cur.next is not None:  # @it-traverse
            cur = cur.next
        cur.next = node  # @it-link

    def insert_at(self, index, value):
        size, c = 0, self.head
        while c is not None:
            size += 1
            c = c.next
        if index < 0 or index > size:  # @ia-invalid
            return False
        if index == 0:  # @ia-head
            self.insert_head(value)
            return True
        prev = self.head
        for _ in range(index - 1):  # @ia-traverse
            prev = prev.next
        node = Node(value)
        node.next = prev.next  # @ia-link-new
        prev.next = node  # @ia-link-prev
        return True

    def delete(self, value):
        prev, cur = None, self.head
        while cur is not None:
            if cur.value == value:  # @del-compare
                if prev is None:
                    self.head = cur.next  # @del-head
                else:
                    prev.next = cur.next  # @del-unlink
                return True
            prev, cur = cur, cur.next
        return False  # @del-miss

    def search(self, value):
        cur = self.head
        while cur is not None:
            if cur.value == value:  # @s-compare,s-found
                return True
            cur = cur.next
        return False  # @s-miss

    def reverse(self):
        prev, cur = None, self.head  # @rev-init
        while cur is not None:
            nxt = cur.next  # @rev-save
            cur.next = prev  # @rev-flip
            prev = cur  # @rev-advance
            cur = nxt
        self.head = prev  # @rev-done`,
});
