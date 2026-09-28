import React, { useState, useEffect } from 'react';
import { 
  X, 
  Mail, 
  Key, 
  Server, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Send,
  ExternalLink,
  ShieldCheck,
  Info
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';

interface AdminSmtpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AdminSmtpModal: React.FC<AdminSmtpModalProps> = ({ isOpen, onClose }) => {
  const [host, setHost] = useState('smtp.gmail.com');
  const [port, setPort] = useState(465);
  const [secure, setSecure] = useState(true);
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  
  const [isConfigured, setIsConfigured] = useState(false);
  const [maskedUser, setMaskedUser] = useState('');
  const [hasPass, setHasPass] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const fetchConfig = async () => {
      try {
        setIsLoading(true);
        setStatusMessage(null);
        const data = await apiClient.getSmtpConfig();
        setIsConfigured(data.isConfigured);
        setHost(data.host || 'smtp.gmail.com');
        setPort(data.port || 465);
        setSecure(data.secure !== false);
        setMaskedUser(data.user || '');
        setHasPass(data.hasPass);
      } catch (err: any) {
        console.error('Failed to load SMTP config:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchConfig();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    if (!user && !maskedUser) {
      setStatusMessage({ type: 'error', text: 'Please enter your Gmail address.' });
      return;
    }

    if (!pass && !hasPass) {
      setStatusMessage({ type: 'error', text: 'Please enter your Gmail App Password (16 characters).' });
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiClient.updateSmtpConfig({
        host,
        port: Number(port),
        secure,
        user: user.trim() || undefined,
        pass: pass.trim() || undefined
      });

      setIsConfigured(res.details.isConfigured);
      setMaskedUser(res.details.user);
      setHasPass(res.details.hasPass);
      setPass('');
      setStatusMessage({ type: 'success', text: 'SMTP configuration updated successfully! Real emails can now be dispatched.' });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to update SMTP settings.' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setStatusMessage(null);
    try {
      const res = await apiClient.testSmtpConnection();
      if (res.success) {
        setStatusMessage({ type: 'success', text: '✓ Connection verified! Gmail SMTP server responded successfully.' });
      } else {
        setStatusMessage({ type: 'error', text: res.message || 'Failed to verify SMTP connection.' });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'SMTP connection test failed. Check your Gmail address and 16-character App Password.' });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-600/30 rounded-lg text-blue-400">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Email (SMTP) Service Configuration</h3>
              <p className="text-xs text-slate-400">Configure Gmail SMTP for live citizen verification emails</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Status Indicator Banner */}
          <div className={`p-3.5 rounded-xl border flex items-start gap-3 text-xs ${
            isConfigured 
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}>
            {isConfigured ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5 flex-1">
              <div className="font-semibold text-sm">
                {isConfigured ? 'SMTP Service is Active' : 'SMTP Credentials Not Configured'}
              </div>
              <p className="leading-relaxed opacity-90">
                {isConfigured 
                  ? `Authenticated as: ${maskedUser}. Citizen emails will be dispatched to real inboxes.`
                  : 'Without SMTP credentials, outgoing verification emails cannot be delivered to user email inboxes.'}
              </p>
            </div>
          </div>

          {/* Feedback message */}
          {statusMessage && (
            <div className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}>
              {statusMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <span className="flex-1">{statusMessage.text}</span>
            </div>
          )}

          {/* Guidance note for Google App Password */}
          <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg text-xs text-blue-900 space-y-1.5">
            <div className="font-bold flex items-center gap-1.5 text-blue-800">
              <Info className="w-4 h-4 text-blue-600 shrink-0" />
              <span>How to use Gmail SMTP:</span>
            </div>
            <ol className="list-decimal pl-4 space-y-1 text-slate-700 text-[11px] leading-relaxed">
              <li>Turn on <strong>2-Step Verification</strong> on your Google Account.</li>
              <li>Search for <strong>"App passwords"</strong> in your Google Account security settings.</li>
              <li>Create an app named <strong>Grievance Portal</strong> and copy the 16-letter code.</li>
              <li>Paste the code below as the <strong>SMTP Password</strong>.</li>
            </ol>
            <a 
              href="https://myaccount.google.com/apppasswords" 
              target="_blank" 
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-900 underline mt-1"
            >
              Open Google App Passwords settings
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Form */}
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Gmail Address <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  value={user}
                  onChange={(e) => setUser(e.target.value)}
                  placeholder={maskedUser || 'your_email@gmail.com'}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                16-Character Gmail App Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Key className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                  placeholder={hasPass ? '•••••••••••••••• (Leave blank to keep existing password)' : 'xxxx xxxx xxxx xxxx'}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-slate-900 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  SMTP Host
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Server className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={host}
                    onChange={(e) => setHost(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  SMTP Port
                </label>
                <input
                  type="number"
                  value={port}
                  onChange={(e) => setPort(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900"
                />
              </div>
            </div>

            {/* Buttons */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={isTesting || !isConfigured}
                className="py-2 px-3.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                title={!isConfigured ? 'Save configuration first to test connection' : ''}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
                <span>{isTesting ? 'Testing...' : 'Test Connection'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="py-2 px-3.5 text-slate-600 hover:text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{isLoading ? 'Saving...' : 'Save Configuration'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>

      </div>
    </div>
  );
};
