export type TransactionType = 'CREDIT' | 'DEBIT';

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}

export interface Account {
  id: string;
  userId: string;
  accountName: string;
  openingBalance: number;
  currentBalance: number;
  createdAt: string;
}

export interface Category {
  id: string;
  userId: string;
  name: string;
  type: TransactionType;
  color: string | null;
  icon: string | null;
  isActive: boolean;
}

export interface Transaction {
  id: string;
  userId: string;
  accountId: string;
  categoryId: string | null;
  type: TransactionType;
  amount: number;
  source: string | null;
  remarks: string | null;
  transactionDate: string;
  createdAt: string;
  updatedAt: string;
  account?: { id: string; accountName: string };
  category?: {
    id: string;
    name: string;
    type: TransactionType;
    color: string | null;
    icon: string | null;
  } | null;
}

export interface PaginatedTransactions {
  items: Transaction[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CategorySummary {
  categoryId: string | null;
  categoryName: string;
  color: string | null;
  icon: string | null;
  type: TransactionType;
  total: number;
  count: number;
}

export interface TransactionSummary {
  totalCredit: number;
  totalDebit: number;
  netBalance: number;
  creditCount: number;
  debitCount: number;
  byCategory: CategorySummary[];
}
