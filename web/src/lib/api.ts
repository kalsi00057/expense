import type {
  Account,
  AuthResponse,
  Category,
  PaginatedTransactions,
  Transaction,
  TransactionSummary,
  TransactionType,
  User,
} from '../types/api';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';
const TOKEN_KEY = 'ex_manage_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { message?: string | string[] };
      if (Array.isArray(data.message)) {
        message = data.message.join(', ');
      } else if (data.message) {
        message = data.message;
      }
    } catch {
      // ignore non-JSON errors
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const api = {
  auth: {
    register: (payload: { name: string; email: string; password: string }) =>
      request<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    login: (payload: { email: string; password: string }) =>
      request<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    me: () => request<User>('/auth/me'),
  },
  accounts: {
    list: () => request<Account[]>('/accounts'),
    create: (payload: { accountName: string; openingBalance?: number }) =>
      request<Account>('/accounts', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (
      id: string,
      payload: { accountName?: string; openingBalance?: number },
    ) =>
      request<Account>(`/accounts/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    remove: (id: string) =>
      request<{ deleted: boolean; id: string }>(`/accounts/${id}`, {
        method: 'DELETE',
      }),
  },
  categories: {
    list: (params?: { type?: TransactionType; activeOnly?: boolean }) => {
      const qs = new URLSearchParams();
      if (params?.type) qs.set('type', params.type);
      if (params?.activeOnly) qs.set('activeOnly', 'true');
      const query = qs.toString();
      return request<Category[]>(`/categories${query ? `?${query}` : ''}`);
    },
    create: (payload: {
      name: string;
      type: TransactionType;
      color?: string;
      icon?: string;
    }) =>
      request<Category>('/categories', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    remove: (id: string) =>
      request<Category | { deleted: boolean; id: string }>(
        `/categories/${id}`,
        { method: 'DELETE' },
      ),
  },
  transactions: {
    list: (params?: {
      accountId?: string;
      type?: TransactionType;
      page?: number;
      limit?: number;
    }) => {
      const qs = new URLSearchParams();
      if (params?.accountId) qs.set('accountId', params.accountId);
      if (params?.type) qs.set('type', params.type);
      if (params?.page) qs.set('page', String(params.page));
      if (params?.limit) qs.set('limit', String(params.limit));
      const query = qs.toString();
      return request<PaginatedTransactions>(
        `/transactions${query ? `?${query}` : ''}`,
      );
    },
    summary: (params?: { accountId?: string; from?: string; to?: string }) => {
      const qs = new URLSearchParams();
      if (params?.accountId) qs.set('accountId', params.accountId);
      if (params?.from) qs.set('from', params.from);
      if (params?.to) qs.set('to', params.to);
      const query = qs.toString();
      return request<TransactionSummary>(
        `/transactions/summary${query ? `?${query}` : ''}`,
      );
    },
    create: (payload: {
      accountId: string;
      categoryId?: string;
      type: TransactionType;
      amount: number;
      source?: string;
      remarks?: string;
      transactionDate: string;
    }) =>
      request<Transaction>('/transactions', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    remove: (id: string) =>
      request<{ deleted: boolean; id: string }>(`/transactions/${id}`, {
        method: 'DELETE',
      }),
  },
};
