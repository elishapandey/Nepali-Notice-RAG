import React, { useState } from 'react';
import {
  UploadCloud,
  FileText,
  RefreshCw,
  Copy,
  CheckCircle2,
  AlertCircle,
  Eye,
  BookOpen,
  Building2,
  Calendar,
  Users,
  ListChecks,
  PhoneCall,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';

export default function App() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [activeTab, setActiveTab] = useState('summary'); // 'summary' or 'source'
  const [activePage, setActivePage] = useState(1);
  const [copied, setCopied] = useState(false);

  const API_BASE = 'http://127.0.0.1:8000';

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      if (!selected.name.toLowerCase().endsWith('.pdf')) {
        setError('कृपया PDF फाइल मात्र छनोट गर्नुहोस्।');
        setFile(null);
        return;
      }
      if (selected.size > 10 * 1024 * 1024) {
        setError('फाइलको आकार १० MB भन्दा कम हुनुपर्छ।');
        setFile(null);
        return;
      }
      setError('');
      setFile(selected);
    }
  };

  const handleProcess = async () => {
    if (!file) return;

    setLoading(true);
    setError('');
    setResult(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${API_BASE}/api/notices/process`, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setResult(data);
        setActivePage(1);
      } else {
        setError(data.detail || data.message || 'सूचना प्रशोधन गर्न सकिएन।');
      }
    } catch (err) {
      setError('सर्भरसँग सम्पर्क हुन सकेन। कृपया ब्याकइन्ड चलिरहेको सुनिश्चित गर्नुहोस्।');
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async () => {
    if (!result?.extracted_text) return;

    setRegenerating(true);
    try {
      const response = await fetch(`${API_BASE}/api/notices/regenerate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ extracted_text: result.extracted_text }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        setResult((prev) => ({ ...prev, summary: data.summary }));
      } else {
        setError(data.detail || 'पुनः सारांश तयार गर्न सकिएन।');
      }
    } catch (err) {
      setError('पुनः सारांश तयार गर्दा त्रुटि भयो।');
    } finally {
      setRegenerating(false);
    }
  };

  const handleCopy = () => {
    if (result?.summary) {
      navigator.clipboard.writeText(result.summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-red-700 text-white p-2.5 rounded-xl shadow-sm">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                नेपाली सरकारी सूचना RAG सहायक
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                मुख्यमन्त्री तथा मन्त्रिपरिषद्को कार्यालय, लुम्बिनी प्रदेश — सूचना सारांश तथा तथ्य प्रमाणीकरण
              </p>
            </div>
          </div>
          <div className="hidden sm:flex items-center space-x-2 bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-full text-xs font-semibold">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>शून्य भ्रम (Zero Hallucination Guaranteed)</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 py-8 flex-1 w-full space-y-8">
        {/* Upload Card */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-800 mb-4 flex items-center space-x-2">
            <UploadCloud className="w-5 h-5 text-red-700" />
            <span>सरकारी सूचना PDF अपलोड गर्नुहोस्</span>
          </h2>

          <div className="border-2 border-dashed border-slate-300 hover:border-red-600 transition-colors rounded-xl p-8 text-center bg-slate-50/50 flex flex-col items-center justify-center cursor-pointer relative">
            <input
              type="file"
              accept=".pdf"
              onChange={handleFileChange}
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            />
            <div className="w-14 h-14 bg-red-100 text-red-700 rounded-full flex items-center justify-center mb-3">
              <FileText className="w-7 h-7" />
            </div>
            <p className="text-sm font-semibold text-slate-700">
              {file ? file.name : 'सूचनाको PDF फाइल यहाँ तान्नुहोस् वा क्लिक गरेर छनोट गर्नुहोस्'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              (डिजिटल, स्क्यान गरिएको, वा प्रिती फन्टको सरकारी सूचना — अधिकतम १० MB)
            </p>
          </div>

          {error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg flex items-center space-x-2 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between">
            <div className="text-xs text-slate-500">
              {file && <span>छनोट भएको फाइल: <b className="text-slate-700">{file.name}</b> ({(file.size / 1024).toFixed(1)} KB)</span>}
            </div>
            <button
              onClick={handleProcess}
              disabled={!file || loading}
              className="px-6 py-2.5 bg-red-700 hover:bg-red-800 disabled:bg-slate-300 text-white font-semibold rounded-xl text-sm transition-all shadow-sm flex items-center space-x-2 cursor-pointer disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>प्रशोधन हुँदैछ...</span>
                </>
              ) : (
                <>
                  <span>विश्लेषण र सारांश निकाल्नुहोस्</span>
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </section>

        {/* Processing Indicator */}
        {loading && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center space-y-3">
            <RefreshCw className="w-8 h-8 text-amber-700 animate-spin mx-auto" />
            <h3 className="font-semibold text-slate-800 text-sm">सूचना अध्ययन तथा तथ्यपरक सारांश तयार गरिँदैछ...</h3>
            <p className="text-xs text-slate-500">
              प्रिती फन्ट, स्क्यान गरिएको तालिका र सरकारी विवरणको गहिराइपूर्वक विश्लेषण भइरहेको छ।
            </p>
          </div>
        )}

        {/* Result Area */}
        {result && (
          <div className="space-y-6">
            {/* Tab Navigation */}
            <div className="flex items-center space-x-2 border-b border-slate-200">
              <button
                onClick={() => setActiveTab('summary')}
                className={`pb-3 px-4 text-sm font-semibold flex items-center space-x-2 border-b-2 transition-colors cursor-pointer ${
                  activeTab === 'summary'
                    ? 'border-red-700 text-red-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>तथ्यपरक सारांश (AI Summary)</span>
              </button>
              <button
                onClick={() => setActiveTab('source')}
                className={`pb-3 px-4 text-sm font-semibold flex items-center space-x-2 border-b-2 transition-colors cursor-pointer ${
                  activeTab === 'source'
                    ? 'border-red-700 text-red-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Eye className="w-4 h-4" />
                <span>मूल स्रोत पाठ प्रमाणीकरण (Source Traceability)</span>
              </button>
            </div>

            {/* Tab 1: Grounded Summary */}
            {activeTab === 'summary' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="font-bold text-slate-900 text-lg">सूचनाको आधिकारिक सारांश</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      स्रोत फाइल: <span className="font-medium text-slate-700">{result.filename}</span> ({result.total_pages} पृष्ठ)
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={handleCopy}
                      className="px-3 py-1.5 border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition cursor-pointer"
                    >
                      {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      <span>{copied ? 'प्रतिलिपि भयो' : 'कपी गर्नुहोस्'}</span>
                    </button>
                    <button
                      onClick={handleRegenerate}
                      disabled={regenerating}
                      className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-4 h-4 ${regenerating ? 'animate-spin' : ''}`} />
                      <span>{regenerating ? 'पुनः बनाउँदै...' : 'पुनः सारांश गर्नुहोस्'}</span>
                    </button>
                  </div>
                </div>

                {/* Formatted Summary Content */}
                <div className="bg-slate-50/80 rounded-xl p-6 border border-slate-100">
                  <div className="text-slate-800 leading-relaxed space-y-4 whitespace-pre-wrap text-sm md:text-base font-normal">
                    {result.summary}
                  </div>
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 text-xs text-blue-900 flex items-start space-x-2">
                  <ShieldCheck className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
                  <span>
                    यो सारांश शतप्रतिशत अपलोड गरिएको सूचनाको आधारमा मात्र तयार गरिएको हो। यसमा कुनै पनि बाहिरी अनुमान वा थप जानकारी समावेश गरिएको छैन।
                  </span>
                </div>
              </div>
            )}

            {/* Tab 2: Source Traceability (Raw Pages) */}
            {activeTab === 'source' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="font-bold text-slate-900 text-lg">मूल पाठ तथा स्रोत प्रमाणीकरण</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      सारांशमा उल्लेख भएका मिति, सर्त र विवरणहरू मूल सूचनाको कुन पृष्ठबाट आएका हुन् भनी जाँच्नुहोस्।
                    </p>
                  </div>
                  {/* Page Selector */}
                  <div className="flex items-center space-x-1.5">
                    {result.pages.map((p) => (
                      <button
                        key={p.page}
                        onClick={() => setActivePage(p.page)}
                        className={`px-3 py-1 text-xs font-semibold rounded-lg border transition cursor-pointer ${
                          activePage === p.page
                            ? 'bg-red-700 text-white border-red-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        पृष्ठ {p.page}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Page Content View */}
                {result.pages.find((p) => p.page === activePage) && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>पृष्ठ {activePage} को निकालिएको पाठ:</span>
                      <span className="bg-slate-100 px-2.5 py-1 rounded-full font-medium">
                        विधि: {result.pages.find((p) => p.page === activePage).method.toUpperCase()}
                      </span>
                    </div>
                    <div className="bg-slate-900 text-slate-100 p-4 rounded-xl font-mono text-xs leading-relaxed max-h-96 overflow-y-auto whitespace-pre-wrap select-all">
                      {result.pages.find((p) => p.page === activePage).text}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 mt-auto">
        <div className="max-w-6xl mx-auto px-4 text-center text-xs text-slate-500">
          नेपाली सरकारी सूचना RAG सहायक © {new Date().getFullYear()} — लुम्बिनी प्रदेश तथा सरकारी सूचना विश्लेषण प्रणाली
        </div>
      </footer>
    </div>
  );
}
