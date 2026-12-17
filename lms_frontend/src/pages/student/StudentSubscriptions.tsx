import React, { useEffect, useState } from 'react';
import { Sparkles, Check, CreditCard, ShieldCheck, ArrowRight } from 'lucide-react';
import { api } from '../../services/api';
import { StudentSubscription } from '../../types';

export const StudentSubscriptions: React.FC = () => {
  const [subscriptions, setSubscriptions] = useState<StudentSubscription[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await api.getSubscriptions();
      setSubscriptions(data);
      setLoading(false);
    };
    load();
  }, []);

  return (
    <div className="space-y-8 max-w-4xl">
      {/* Header */}
      <div className="pb-6 border-b border-slate-200">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold mb-2">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Membership & Pass</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Active Subscriptions & Plans
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Manage recurring academy memberships, billing cycles, and payment methods.
        </p>
      </div>

      {loading ? (
        <div className="h-64 bg-slate-200 rounded-3xl animate-pulse"></div>
      ) : subscriptions.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-3">
          <Sparkles className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">No Active Subscriptions</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            You do not currently have an active recurring pass. Individual course purchases remain accessible forever.
          </p>
        </div>
      ) : (
        subscriptions.map((sub) => (
          <div
            key={sub.id}
            className="bg-white rounded-3xl border-2 border-emerald-200 p-6 sm:p-8 shadow-xl space-y-6 relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 bg-gradient-to-l from-emerald-600 to-teal-700 text-white px-6 py-1 rounded-bl-2xl text-[10px] font-bold uppercase tracking-wider">
              {sub.status}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Current Membership</span>
                <h3 className="text-2xl font-black text-slate-900 mt-1">{sub.plan_name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">Next automatic billing renewal: <strong>{sub.renewal_date || 'N/A'}</strong></p>
              </div>

              <div className="text-left sm:text-right">
                <span className="text-3xl font-black text-slate-900">${sub.price}</span>
                <span className="text-xs text-slate-400 font-medium">/{sub.billing_period || 'month'}</span>
              </div>
            </div>

            {/* Included Features */}
            {sub.features && sub.features.length > 0 && (
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider">Included in your plan:</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {sub.features.map((f, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Payment method used & Cancel */}
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-xs text-slate-600 font-medium">
                <CreditCard className="w-4 h-4 text-slate-400" />
                <span>{sub.card_last4 ? `Billed to card ending in ${sub.card_last4}` : 'Billed via Secure Gateway'}</span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => alert('Subscription management portal: You can pause or cancel at any time.')}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Manage Billing
                </button>
                <button
                  onClick={() => alert('Plan is up to date!')}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
                >
                  Change Plan Tier
                </button>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
};
