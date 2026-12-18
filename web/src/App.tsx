import {
  ArrowLeftRight,
  LayoutDashboard,
  LogOut,
  Plus,
  Tags,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { DashboardCharts } from './components/DashboardCharts';
import { TransactionModal } from './components/TransactionModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { api } from './lib/api';
import type {
  Account,
  Category,
  Transaction,
  TransactionSummary,
  TransactionType,
} from './types/api';

type Tab = 'overview' | 'transactions' | 'accounts' | 'categories';

function Workspace() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<TransactionSummary>({
    totalCredit: 0,
    totalDebit: 0,
    netBalance: 0,
    creditCount: 0,
    debitCount: 0,
    byCategory: [],
  });
  const [showTxModal, setShowTxModal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Quick-create form state
  const [accountName, setAccountName] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [categoryName, setCategoryName] = useState('');
  const [categoryType, setCategoryType] = useState<TransactionType>('DEBIT');
  const [categoryColor, setCategoryColor] = useState('#38bdf8');

  const refreshData = useCallback(async () => {
    try {
      setError(null);
      const [accList, catList, txPage, sum] = await Promise.all([
        api.accounts.list(),
        api.categories.list(),
        api.transactions.list({ limit: 50 }),
        api.transactions.summary(),
      ]);
      setAccounts(accList);
      setCategories(catList);
      setTransactions(txPage.items);
      setSummary(sum);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not reach the backend API on /api',
      );
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  async function handleCreateAccount(e: FormEvent) {
    e.preventDefault();
    if (!accountName.trim()) return;
    await api.accounts.create({
      accountName: accountName.trim(),
      openingBalance: Number(openingBalance || 0),
    });
    setAccountName('');
    setOpeningBalance('0');
    await refreshData();
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    if (!categoryName.trim()) return;
    await api.categories.create({
      name: categoryName.trim(),
      type: categoryType,
      color: categoryColor,
    });
    setCategoryName('');
    await refreshData();
  }

  const totalAccountBalance = accounts.reduce(
    (sum, acc) => sum + acc.currentBalance,
    0,
  );

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="auth-brand">
          <span className="brand-dot" />
          <div>
            <h1>LedgerFlow</h1>
            <small className="muted">Signed in as {user?.name}</small>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn-primary"
            disabled={accounts.length === 0}
            onClick={() => setShowTxModal(true)}
            title={
              accounts.length === 0
                ? 'Create an account first'
                : 'Record transaction'
            }
          >
            <Plus size={16} /> New Transaction
          </button>
          <button type="button" className="btn-secondary" onClick={logout}>
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </header>

      <nav className="nav-tabs">
        <button
          type="button"
          className={tab === 'overview' ? 'active' : ''}
          onClick={() => setTab('overview')}
        >
          <LayoutDashboard size={16} /> Overview
        </button>
        <button
          type="button"
          className={tab === 'transactions' ? 'active' : ''}
          onClick={() => setTab('transactions')}
        >
          <ArrowLeftRight size={16} /> Transactions
        </button>
        <button
          type="button"
          className={tab === 'accounts' ? 'active' : ''}
          onClick={() => setTab('accounts')}
        >
          <Wallet size={16} /> Accounts
        </button>
        <button
          type="button"
          className={tab === 'categories' ? 'active' : ''}
          onClick={() => setTab('categories')}
        >
          <Tags size={16} /> Categories
        </button>
      </nav>

      {error && (
        <div className="alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {tab === 'overview' && (
        <>
          <div className="kpi-grid">
            <div className="card">
              <span className="muted">Total Account Balance</span>
              <div className="kpi-value">${totalAccountBalance.toFixed(2)}</div>
            </div>
            <div className="card">
              <span className="muted">Total Credits ({summary.creditCount})</span>
              <div className="kpi-value text-green">
                +${summary.totalCredit.toFixed(2)}
              </div>
            </div>
            <div className="card">
              <span className="muted">Total Debits ({summary.debitCount})</span>
              <div className="kpi-value text-red">
                -${summary.totalDebit.toFixed(2)}
              </div>
            </div>
            <div className="card">
              <span className="muted">Net Cash Flow</span>
              <div className="kpi-value">${summary.netBalance.toFixed(2)}</div>
            </div>
          </div>

          <DashboardCharts summary={summary} />
        </>
      )}

      {tab === 'transactions' && (
        <section className="card">
          <h3>Recent Transactions</h3>
          {transactions.length === 0 ? (
            <p className="muted">
              No transactions yet. Create an account and record your first
              credit or debit.
            </p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Account</th>
                    <th>Category</th>
                    <th>Source / Remarks</th>
                    <th>Amount</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td>{tx.transactionDate.slice(0, 10)}</td>
                      <td>
                        <span
                          className={`badge ${
                            tx.type === 'CREDIT'
                              ? 'badge-credit'
                              : 'badge-debit'
                          }`}
                        >
                          {tx.type}
                        </span>
                      </td>
                      <td>{tx.account?.accountName ?? '-'}</td>
                      <td>{tx.category?.name ?? 'Uncategorized'}</td>
                      <td>{tx.source ?? tx.remarks ?? '-'}</td>
                      <td
                        className={
                          tx.type === 'CREDIT' ? 'text-green' : 'text-red'
                        }
                      >
                        {tx.type === 'CREDIT' ? '+' : '-'}$
                        {tx.amount.toFixed(2)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={async () => {
                            await api.transactions.remove(tx.id);
                            await refreshData();
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'accounts' && (
        <section className="card">
          <h3>Accounts</h3>
          <form onSubmit={handleCreateAccount} className="inline-form">
            <input
              type="text"
              required
              placeholder="Account name (e.g. Main Checking)"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
            />
            <input
              type="number"
              step="0.01"
              placeholder="Opening balance"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
            />
            <button type="submit" className="btn-primary">
              Add Account
            </button>
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Opening Balance</th>
                  <th>Current Balance</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {accounts.map((acc) => (
                  <tr key={acc.id}>
                    <td>{acc.accountName}</td>
                    <td>${acc.openingBalance.toFixed(2)}</td>
                    <td>${acc.currentBalance.toFixed(2)}</td>
                    <td>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={async () => {
                          await api.accounts.remove(acc.id);
                          await refreshData();
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'categories' && (
        <section className="card">
          <h3>Categories</h3>
          <form onSubmit={handleCreateCategory} className="inline-form">
            <input
              type="text"
              required
              placeholder="Category name (e.g. Groceries)"
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
            />
            <select
              value={categoryType}
              onChange={(e) =>
                setCategoryType(e.target.value as TransactionType)
              }
            >
              <option value="DEBIT">DEBIT</option>
              <option value="CREDIT">CREDIT</option>
            </select>
            <input
              type="color"
              value={categoryColor}
              onChange={(e) => setCategoryColor(e.target.value)}
              aria-label="Category color"
            />
            <button type="submit" className="btn-primary">
              Add Category
            </button>
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => (
                  <tr key={cat.id}>
                    <td>{cat.name}</td>
                    <td>
                      <span
                        className={`badge ${
                          cat.type === 'CREDIT'
                            ? 'badge-credit'
                            : 'badge-debit'
                        }`}
                      >
                        {cat.type}
                      </span>
                    </td>
                    <td>{cat.isActive ? 'Active' : 'Inactive'}</td>
                    <td>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={async () => {
                          await api.categories.remove(cat.id);
                          await refreshData();
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {showTxModal && (
        <TransactionModal
          accounts={accounts}
          categories={categories}
          onClose={() => setShowTxModal(false)}
          onCreated={refreshData}
        />
      )}
    </div>
  );
}

function Root() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="auth-shell">
        <p className="muted">Loading...</p>
      </div>
    );
  }
  return user ? <Workspace /> : <AuthScreen />;
}

export default function App() {
  return (
    <AuthProvider>
      <Root />
    </AuthProvider>
  );
}
