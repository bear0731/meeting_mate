import { useState, useEffect, useRef } from 'react';
import { Mic, Square, FileText, Mail, Sparkles, RefreshCw, CheckCircle2, AlertCircle, Settings, Link as LinkIcon } from 'lucide-react';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import emailjs from '@emailjs/browser';

interface EmailConfig {
  serviceId: string;
  templateId: string;
  publicKey: string;
}

function App() {
  // Speech Recognition
  const {
    isListening,
    transcriptHistory,
    interimTranscript,
    startListening,
    stopListening,
    resetTranscript
  } = useSpeechRecognition();

  // State for AI Summary
  const [summary, setSummary] = useState<{ summary: string; todos: string[] } | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Email State
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailRecipients, setEmailRecipients] = useState('');

  // EmailJS Config
  const [emailConfig, setEmailConfig] = useState<EmailConfig>({
    serviceId: '',
    templateId: '',
    publicKey: ''
  });
  const [showEmailSettings, setShowEmailSettings] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  const transcriptEndRef = useRef<HTMLDivElement>(null);

  // Load EmailJS config from localStorage on mount
  useEffect(() => {
    const savedConfig = localStorage.getItem('meeting-mate-email-config');
    if (savedConfig) {
      try {
        setEmailConfig(JSON.parse(savedConfig));
      } catch (e) {
        console.error('Failed to parse saved email config');
      }
    }
  }, []);

  const saveEmailConfig = (config: EmailConfig) => {
    setEmailConfig(config);
    localStorage.setItem('meeting-mate-email-config', JSON.stringify(config));
    setShowEmailSettings(false);
  };

  // Auto-scroll to bottom of transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcriptHistory, interimTranscript]);

  const handleSummarize = async () => {
    // Combine transcript history into a single text
    const fullText = transcriptHistory.map(s => s.text).join('\n');

    if (!fullText) return;

    setIsSummarizing(true);
    setError(null);

    try {
      const response = await fetch('/api/summarize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ transcript: fullText }),
      });

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('API Endpoint not found. Please use "npm run pages:dev" to test AI features locally.');
        }
        throw new Error('Failed to generate summary');
      }

      const data = await response.json();
      setSummary(data);
    } catch (e: any) {
      console.error(e);
      setError(e.message || 'An error occurred');
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleSendEmail = async () => {
    if (!summary) return;

    // Check if EmailJS is configured
    if (!emailConfig.serviceId || !emailConfig.templateId || !emailConfig.publicKey) {
      setShowEmailSettings(true);
      return;
    }

    setIsSendingEmail(true);

    const templateParams = {
      to_email: emailRecipients,
      summary: summary.summary,
      action_items: summary.todos.map(t => `- ${t}`).join('\n'),
      meeting_date: new Date().toLocaleDateString()
    };

    try {
      await emailjs.send(
        emailConfig.serviceId,
        emailConfig.templateId,
        templateParams,
        emailConfig.publicKey
      );
      alert('Email sent successfully!');
      setShowEmailModal(false);
    } catch (error) {
      console.error('FAILED...', error);
      alert('Failed to send email. Please check your configuration.');
    } finally {
      setIsSendingEmail(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8 flex flex-col gap-6 select-none font-sans overflow-hidden">
      {/* Header */}
      <header className="flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 ring-1 ring-white/10">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-200 via-indigo-400 to-violet-400">
              Meeting Mate
            </h1>
            <p className="text-xs text-slate-500 font-medium tracking-wide uppercase">
              Personal Assistant
            </p>
          </div>
        </div>
      </header>

      {/* Email Modal */}
      {showEmailModal && summary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-white/10 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Mail className="w-5 h-5 text-indigo-400" />
                Share Summary
              </h3>
              <button
                onClick={() => setShowEmailSettings(!showEmailSettings)}
                className="p-2 hover:bg-white/10 rounded-lg transition-colors text-slate-400 hover:text-white"
                title="Settings"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>

            {showEmailSettings || (!emailConfig.serviceId && !emailConfig.publicKey) ? (
              <div className="space-y-4 mb-4 p-4 bg-black/20 rounded-xl border border-white/5">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center text-xs font-bold">1</div>
                  <h4 className="text-sm font-semibold text-white">One-time Setup</h4>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  To send emails automatically in the background, we need to connect to a free EmailJS account.
                  You only need to do this once.
                </p>

                <div className="grid gap-3">
                  <a href="https://dashboard.emailjs.com/sign-up" target="_blank" className="text-xs text-indigo-300 hover:text-indigo-200 flex items-center gap-1 hover:underline">
                    1. Sign up for free at EmailJS <LinkIcon className="w-3 h-3" />
                  </a>
                  <div className="text-xs text-slate-500">
                    2. Create a generic "Gmail" service.
                  </div>
                  <div className="text-xs text-slate-500">
                    3. Create a template with: <code className="text-indigo-300">{`{{to_email}}`}</code>, <code className="text-indigo-300">{`{{summary}}`}</code>, <code className="text-indigo-300">{`{{action_items}}`}</code>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Service ID</label>
                    <input
                      type="text"
                      placeholder="e.g. service_xyz"
                      value={emailConfig.serviceId}
                      onChange={(e) => setEmailConfig(prev => ({ ...prev, serviceId: e.target.value }))}
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Template ID</label>
                    <input
                      type="text"
                      placeholder="e.g. template_abc"
                      value={emailConfig.templateId}
                      onChange={(e) => setEmailConfig(prev => ({ ...prev, templateId: e.target.value }))}
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Public Key</label>
                    <input
                      type="text"
                      placeholder="e.g. user_123456"
                      value={emailConfig.publicKey}
                      onChange={(e) => setEmailConfig(prev => ({ ...prev, publicKey: e.target.value }))}
                      className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <button
                  onClick={() => saveEmailConfig(emailConfig)}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium transition-colors"
                >
                  Save Configuration
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Recipients (comma separated)</label>
                  <input
                    type="text"
                    placeholder="colleague@example.com, boss@example.com"
                    value={emailRecipients}
                    onChange={(e) => setEmailRecipients(e.target.value)}
                    className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="p-4 bg-white/5 rounded-xl border border-white/5 max-h-60 overflow-y-auto scrollbar-hide">
                  <h4 className="text-xs font-semibold text-slate-300 mb-2">Preview:</h4>
                  <div className="text-xs text-slate-400 whitespace-pre-wrap">
                    <p className="font-bold text-slate-300 mb-1">Subject: Meeting Summary & Action Items</p>
                    <hr className="border-white/10 my-2" />
                    {summary.summary}
                    <br /><br />
                    <strong>Action Items:</strong>
                    <ul className="list-disc pl-4 mt-1">
                      {summary.todos.map((t, i) => <li key={i}>{t}</li>)}
                    </ul>
                  </div>
                </div>

                <button
                  onClick={handleSendEmail}
                  disabled={isSendingEmail}
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/50 text-white rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
                >
                  {isSendingEmail ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Mail className="w-4 h-4" />
                      Send Email
                    </>
                  )}
                </button>
              </div>
            )}

            <button
              onClick={() => setShowEmailModal(false)}
              className="mt-4 w-full py-2 text-slate-400 hover:text-white text-sm transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-0">

        {/* Left: Transcript */}
        <div className="flex flex-col gap-4 min-h-0">
          <div className="flex justify-between items-center px-1">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-indigo-500"></div>
              Live Transcript
            </h2>
            {isListening && (
              <span className="flex items-center gap-2 text-xs text-rose-400 animate-pulse font-medium bg-rose-500/10 px-2 py-1 rounded-full border border-rose-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                Recording
              </span>
            )}
          </div>

          <div className="flex-1 glass-panel rounded-2xl p-6 overflow-y-auto relative group scrollbar-hide flex flex-col gap-4">
            {transcriptHistory.length === 0 && !interimTranscript ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-600 gap-4">
                <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center">
                  <Mic className="w-8 h-8 opacity-20" />
                </div>
                <p className="text-sm font-medium opacity-50">Start recording to see transcript...</p>
              </div>
            ) : (
              <>
                {transcriptHistory.map((segment, idx) => (
                  <div key={idx} className="flex flex-col items-start">
                    <div className="max-w-[100%] px-4 py-3 rounded-2xl text-sm leading-relaxed bg-white/5 border border-white/10 text-slate-200 rounded-tl-sm">
                      {segment.text}
                    </div>
                  </div>
                ))}

                {/* Interim Result (Being spoken now) */}
                {interimTranscript && (
                  <div className="flex flex-col items-start opacity-70">
                    <div className="max-w-[100%] px-4 py-3 rounded-2xl text-sm leading-relaxed bg-indigo-500/10 border border-indigo-500/10 text-indigo-100/80 rounded-tl-sm italic">
                      {interimTranscript}
                    </div>
                  </div>
                )}
                <div ref={transcriptEndRef} />
              </>
            )}
          </div>

          {/* Controls */}
          <div className="flex gap-4">
            {!isListening ? (
              <button
                onClick={startListening}
                className="flex-1 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white py-4 rounded-2xl font-semibold flex items-center justify-center gap-3 transition-all shadow-xl shadow-indigo-500/20 active:scale-[0.98] ring-1 ring-white/10"
              >
                <Mic className="w-6 h-6" />
                Start Recording
              </button>
            ) : (
              <button
                onClick={stopListening}
                className="flex-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 py-4 rounded-2xl font-semibold flex items-center justify-center gap-3 transition-all active:scale-[0.98]"
              >
                <Square className="w-6 h-6 fill-current" />
                Stop Recording
              </button>
            )}
            <button
              onClick={resetTranscript}
              className="px-6 rounded-2xl glass-button text-slate-400 hover:text-white"
              title="Clear Transcript"
            >
              <RefreshCw className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Right: Summary & Actions */}
        <div className="flex flex-col gap-4 min-h-0">
          <div className="flex justify-between items-center px-1">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
              AI Summary
            </h2>
            {summary && (
              <button onClick={() => setShowEmailModal(true)} className="text-xs font-medium text-indigo-300 hover:text-indigo-200 flex items-center gap-1.5 bg-indigo-500/10 px-3 py-1.5 rounded-full border border-indigo-500/20 transition-colors">
                <Mail className="w-3.5 h-3.5" />
                Share Summary
              </button>
            )}
          </div>

          <div className="flex-1 glass-panel rounded-2xl p-1 overflow-hidden relative flex flex-col">
            {!summary ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-600 gap-6 p-8 text-center">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-white/5 to-transparent flex items-center justify-center border border-white/5">
                  <FileText className="w-10 h-10 opacity-20" />
                </div>
                <div className="max-w-xs">
                  <p className="text-slate-400 font-medium mb-2">Ready to Summarize</p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Once you have a transcript, click the button below to generate a concise summary and action items using AI.
                  </p>
                </div>

                {error && (
                  <div className="flex items-center gap-2 text-rose-400 text-xs bg-rose-500/10 px-4 py-2 rounded-lg border border-rose-500/20">
                    <AlertCircle className="w-4 h-4" />
                    {error}
                  </div>
                )}

                <button
                  onClick={handleSummarize}
                  disabled={transcriptHistory.length === 0 || isSummarizing}
                  className="px-8 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-3 font-medium group"
                >
                  {isSummarizing ? (
                    <>
                      <RefreshCw className="w-5 h-5 animate-spin text-indigo-400" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5 text-indigo-400 group-hover:text-indigo-300 transition-colors" />
                      Generate Summary
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-6 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 scrollbar-hide">
                <div className="space-y-3">
                  <h3 className="text-indigo-300 font-medium text-sm uppercase tracking-wider flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Executive Summary
                  </h3>
                  <div className="p-4 rounded-xl bg-white/5 border border-white/5 text-slate-300 leading-relaxed text-sm shadow-inner">
                    {summary.summary}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-emerald-300 font-medium text-sm uppercase tracking-wider flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    Action Items
                  </h3>
                  <ul className="space-y-2">
                    {summary.todos.map((todo, i) => (
                      <li key={i} className="flex items-start gap-3 text-sm text-slate-300 group bg-white/5 p-3 rounded-lg border border-white/5 hover:border-white/10 transition-colors">
                        <div className="mt-0.5 w-5 h-5 rounded-full border-2 border-emerald-500/30 flex items-center justify-center group-hover:border-emerald-500/60 transition-colors">
                          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                        <span className="flex-1">{todo}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 flex justify-center">
                  <button
                    onClick={() => setSummary(null)}
                    className="text-xs text-slate-500 hover:text-slate-400 transition-colors"
                  >
                    Clear Summary
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

export default App;
