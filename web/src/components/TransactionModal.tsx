import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { api } from '../lib/api';
import type { Account, Category, TransactionType } from '../types/api';

interface TransactionModalProps {
  accounts: Account[];
  categories: Category[];
  onClose: () => void;
  onCreated: () => Promise<void>;
}

export function TransactionModal({
  accounts,
  categories,
  onClose,
  onCreated,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>('DEBIT');
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState('');
  const [remarks, setRemarks] = useState('');
  const [transactionDate, setTransactionDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const matchingCategories = categories.filter(
    (c) => c.type === type && c.isActive,
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.transactions.create({
        accountId,
        categoryId: categoryId || undefined,
        type,
        amount: Number(amount),
        source: source.trim() || undefined,
        remarks: remarks.trim() || undefined,
        transactionDate: new Date(transactionDate).toISOString(),
      });
      await onCreated();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to create transaction',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h3>Record Transaction</h3>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="stack">
          <div className="tab-switch">
            <button
              type="button"
              className={type === 'DEBIT' ? 'active' : ''}
              onClick={() => {
                setType('DEBIT');
                setCategoryId('');
              }}
            >
              Debit (Expense)
            </button>
            <button
              type="button"
              className={type === 'CREDIT' ? 'active' : ''}
              onClick={() => {
                setType('CREDIT');
                setCategoryId('');
              }}
            >
              Credit (Income)
            </button>
          </div>

          <label className="field">
            <span>Account</span>
            <select
              required
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.accountName} (${acc.currentBalance.toFixed(2)})
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Category</span>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Uncategorized</option>
              {matchingCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </label>

          <div className="row-2">
            <label className="field">
              <span>Amount</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
              />
            </label>

            <label className="field">
              <span>Date</span>
              <input
                type="date"
                required
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
              />
            </label>
          </div>

          <label className="field">
            <span>Source / Merchant</span>
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder={type === 'CREDIT' ? 'Employer' : 'Grocery Store'}
            />
          </label>

          <label className="field">
            <span>Remarks</span>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional note"
            />
          </label>

          {error && <div className="alert-error">{error}</div>}

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={submitting || !accountId}
            >
              {submitting ? 'Saving...' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
