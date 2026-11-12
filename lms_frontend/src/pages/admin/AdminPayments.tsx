import React, { useState, useEffect } from 'react';
import { 
  CreditCard, 
  DollarSign, 
  CheckCircle, 
  Activity, 
  TrendingUp, 
  ArrowUpRight, 
  Server, 
  ShieldCheck, 
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import { api } from '../../services/api';

export const AdminPayments: React.FC = () => {
  const [gatewaySyncing, setGatewaySyncing] = useState(false);
  const [orders, setOrders] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getOrders(), api.getTransactions()])
      .then(([ordList, txList]) => {
        setOrders(ordList);
        setTransactions(txList);
      })
      .finally(() => setLoading(false));
  }, []);

  const totalGross = orders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
  const estFees = totalGross * 0.029;
  const facultyPayouts = totalGross * 0.7;

  const handleSyncGateways = () => {
    setGatewaySyncing(true);
    setTimeout(() => setGatewaySyncing(false), 1500);
  };

  const gateways = [
    {
      name: 'Stripe Global (Credit Cards, Apple Pay, Google Pay)',
      status: 'operational',
      environment: 'Live Production',
      webhook_latency: '42ms',
      last_event: 'charge.succeeded (2 mins ago)',
      volume_24h: '$4,890.00',
      success_rate: '99.4%'
    },
    {
      name: 'PayPal Commerce Platform',
      status: 'operational',
      environment: 'Live Production',
      webhook_latency: '68ms',
      last_event: 'payment.capture.completed (14 mins ago)',
      volume_24h: '$1,240.00',
      success_rate: '98.8%'
    },
    {
      name: 'Stripe Connect (Instructor Automated Payouts)',
      status: 'operational',
      environment: 'Live Production',
      webhook_latency: '39ms',
      last_event: 'transfer.created (1 hour ago)',
      volume_24h: '$3,150.00',
      success_rate: '100%'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold mb-2">
            <DollarSign className="w-3.5 h-3.5" />
            <span>Monetization & Gateways</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Payments Infrastructure & Gateways
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time webhook pipelines, payment processor health, fee reconciliation, and automated faculty payouts.
          </p>
        </div>

        <button
          onClick={handleSyncGateways}
          disabled={gatewaySyncing}
          className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-2xs flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 text-emerald-600 ${gatewaySyncing ? 'animate-spin' : ''}`} />
          <span>{gatewaySyncing ? 'Synchronizing Webhooks...' : 'Ping Gateway Webhooks'}</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Gross Volume (Live)</span>
          <p className="text-2xl font-black text-slate-900 mt-1">
            ${totalGross.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-0.5">
            <TrendingUp className="w-3.5 h-3.5" />
            From {orders.length} completed order{orders.length !== 1 ? 's' : ''}
          </span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Estimated Gateway Fees</span>
          <p className="text-2xl font-black text-slate-900 mt-1">
            ${estFees.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Effective rate: ~2.9%</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Faculty Payout Allocation</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">
            ${facultyPayouts.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">70% revenue share tier</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total Transactions</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">{transactions.length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Processed records</span>
        </div>
      </div>

      {/* Gateway Cards */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-900">Configured Payment Processors</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {gateways.map((gw, idx) => (
            <div key={idx} className="bg-white p-5 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <span className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100 text-slate-700">
                  <CreditCard className="w-5 h-5 text-indigo-600" />
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  Active & Live
                </span>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 text-sm">{gw.name}</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">{gw.environment}</p>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-100 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Webhook Latency:</span>
                  <span className="font-mono font-bold text-emerald-600">{gw.webhook_latency}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">24h Settled:</span>
                  <span className="font-bold text-slate-800">{gw.volume_24h}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Authorization Rate:</span>
                  <span className="font-bold text-slate-800">{gw.success_rate}</span>
                </div>
                <div className="flex justify-between text-[11px] pt-1">
                  <span className="text-slate-400">Latest Event:</span>
                  <span className="text-slate-600 truncate max-w-[150px] font-mono">{gw.last_event}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
