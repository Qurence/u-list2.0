export interface Person {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
}

export interface Product {
  id: string;
  name: string;
  quantity: number;
  checked: boolean;
  createdAt: string;
}

export interface ListSummary {
  id: string;
  name: string;
  isOwner: boolean;
  total: number;
  bought: number;
  preview: string[];
  members: Person[];
}

export interface ListDetail {
  id: string;
  name: string;
  ownerId: string;
  members: Person[];
  products: Product[];
}

export interface InviteInfo {
  listId: string;
  listName: string;
  inviterName: string;
  memberCount: number;
}

export interface PushPrefs {
  notifyInvites: boolean;
  notifyProducts: boolean;
}
