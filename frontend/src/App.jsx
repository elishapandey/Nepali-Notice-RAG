import React, { useState, useRef } from 'react';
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
  Trash2,
  ShieldCheck,
  ChevronRight,
  Layers,
  MessageSquare,
  Send,
  HelpCircle,
  Download,
  Volume2,
  Square,
  Pause,
  Plus
} from 'lucide-react';

export default function App() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState('');
  const [documents, setDocuments] = useState([]);
  const [selectedDocIndex, setSelectedDocIndex] = useState(0);
  const [activeTab, setActiveTab] = useState('summary');
  const [activePage, setActivePage] = useState(1);
  const [copied, setCopied] = useState(false);
  // Q&A Copy Feedback State
  const [copiedChatIndex, setCopiedChatIndex] = useState(null);

  // Audio State
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isPausedAudio, setIsPausedAudio] = useState(false);
  const audioRef = useRef(null);

  // Chat State
  const [chatHistories, setChatHistories] = useState({});
  const [question, setQuestion] = useState('');
  const [answering, setAnswering] = useState(false);

  const API_BASE = 'http://127.0.0.1:8000';

  const DEFAULT_QUESTIONS = [
    'यस सूचनाको मुख्य विषय के हो?',
    'निवेदन वा प्रस्ताव पेश गर्ने अन्तिम म्याद कहिलेसम्म हो?',
    'सम्पर्क व्यक्ति र आवश्यक कागजात के-के हुन्?'
  ];

  const handleFilesSelected = (selectedFiles) => {
    const validPdfs = [];
    let errorMsg = '';

    for (let f of selectedFiles) {
      if (!f.name.toLowerCase().endsWith('.pdf')) {
        errorMsg = 'कृपया PDF फाइलहरू मात्र छनोट गर्नुहोस्।';
        continue;
      }
      if (f.size > 10 * 1024 * 1024) {
        errorMsg = '१० MB भन्दा ठूला फाइलहरू समावेश गर्न सकिँदैन।';
        continue;
      }
      if (!files.some((existing) => existing.name === f.name && existing.size === f.size)) {
        validPdfs.push(f);
      }
    }

    if (errorMsg && validPdfs.length === 0) {
      setError(errorMsg);
      return;
    }

    setError('');
    setFiles((prev) => [...prev, ...validPdfs]);
  };

  const handleRemoveFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleResetSession = () => {
    handleStopSpeech();
    setFiles([]);
    setDocuments([]);
    setSelectedDocIndex(0);
    setActivePage(1);
    setChatHistories({});
    setError('');
    setQuestion('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleProcessAll = async () => {
    if (files.length === 0) return;

    setLoading(true);
    setError('');
    setDocuments([]);
    setChatHistories({});
    handleStopSpeech();

    const formData = new FormData();
    files.forEach((f) => {
      formData.append('files', f);
    });

    try {
      const response = await fetch(`${API_BASE}/api/notices/process`, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setDocuments(data.documents);
        setSelectedDocIndex(0);
        setActivePage(1);
        setActiveTab('summary');
      } else {
        setError(data.detail || 'सूचना प्रशोधन गर्न सकिएन।');
      }
    } catch (err) {
      setError('सर्भरसँग सम्पर्क हुन सकेन। कृपया ब्याकइन्ड चलिरहेको सुनिश्चित गर्नुहोस्।');
    } finally {
      setLoading(false);
    }
  };

  const currentDoc = documents[selectedDocIndex] || null;
  const currentChat = chatHistories[selectedDocIndex] || [];

  const handleRegenerate = async () => {
    if (!currentDoc?.extracted_text) return;

    handleStopSpeech();
    setRegenerating(true);
    try {
      const response = await fetch(`${API_BASE}/api/notices/regenerate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ extracted_text: currentDoc.extracted_text }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        setDocuments((prev) =>
          prev.map((doc, idx) =>
            idx === selectedDocIndex ? { ...doc, summary: data.summary } : doc
          )
        );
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
    if (currentDoc?.summary) {
      navigator.clipboard.writeText(currentDoc.summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleCopyChatAnswer = async (index, questionText, answerText) => {
    const formattedCopyText = questionText
      ? `प्रश्न: ${questionText}\nउत्तर: ${answerText}`
      : answerText;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(formattedCopyText);
      } else {
        // Fallback for all browser environments
        const textArea = document.createElement('textarea');
        textArea.value = formattedCopyText;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }

      setCopiedChatIndex(index);
      setTimeout(() => setCopiedChatIndex(null), 2000);
    } catch (err) {
      console.error('Failed to copy', err);
    }
  };

  const handleDownloadPdf = async () => {
    if (!currentDoc?.summary) return;

    try {
      const response = await fetch(`${API_BASE}/api/notices/export-pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: currentDoc.filename,
          summary: currentDoc.summary,
          total_pages: currentDoc.total_pages || 1,
        }),
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        const baseName = currentDoc.filename.replace(/\.pdf$/i, '');
        a.href = url;
        a.download = `${baseName}_summarized.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error('PDF Download failed', err);
    }
  };

  // Audio Controls
  const cleanTextForSpeech = (text) => {
    if (!text) return '';
    return text
      .replace(/[*#_=~`|]/g, '')
      .replace(/===.*?===/g, '')
      .replace(/\[स्रोत:.*?\]/g, '')
      .replace(/https?:\/\/\S+/g, 'वेबसाइट')
      .replace(/[^\u0900-\u097F0-9\s,।?]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const handleToggleSpeech = async () => {
    // If playing -> Stop
    if (isPlayingAudio) {
      handleStopSpeech();
      return;
    }

    const textToSpeak = cleanTextForSpeech(currentDoc?.summary);
    if (!textToSpeak) return;

    setIsPlayingAudio(true);

    try {
      // Call backend pure Nepali voice engine (lang='ne')
      const response = await fetch(`${API_BASE}/api/notices/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textToSpeak }),
      });

      if (response.ok) {
        const audioBlob = await response.blob();
        const audioUrl = window.URL.createObjectURL(audioBlob);

        const audio = new Audio(audioUrl);
        audioRef.current = audio;

        audio.onplay = () => setIsPlayingAudio(true);
        audio.onended = () => {
          setIsPlayingAudio(false);
          window.URL.revokeObjectURL(audioUrl);
        };
        audio.onerror = () => {
          setIsPlayingAudio(false);
          alert('अडियो बजाउन सकिएन।');
        };

        await audio.play();
      } else {
        setIsPlayingAudio(false);
      }
    } catch (err) {
      setIsPlayingAudio(false);
      console.error('Nepali TTS error', err);
    }
  };
   

  const handleGoogleTtsFallback = (text) => {
    try {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const query = encodeURIComponent(text.slice(0, 180));
      const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=ne&client=tw-ob&q=${query}`;
      const audio = new Audio(ttsUrl);
      audioRef.current = audio;

      audio.onplay = () => setIsPlayingAudio(true);
      audio.onended = () => setIsPlayingAudio(false);
      audio.onerror = () => setIsPlayingAudio(false);

      audio.play().catch(() => setIsPlayingAudio(false));
    } catch (e) {
      setIsPlayingAudio(false);
    }
  };

  const handleStopSpeech = () => {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlayingAudio(false);
    setIsPausedAudio(false);
  };

  // Chat Handlers
  const handleSendQuestion = async (customQ = null) => {
    const qToSend = (customQ || question).trim();
    if (!qToSend || !currentDoc || answering) return;

    const userMsg = { sender: 'user', text: qToSend };
    setChatHistories((prev) => ({
      ...prev,
      [selectedDocIndex]: [...(prev[selectedDocIndex] || []), userMsg],
    }));

    if (!customQ) setQuestion('');
    setAnswering(true);

    try {
      const response = await fetch(`${API_BASE}/api/notices/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: qToSend,
          extracted_text: currentDoc.extracted_text,
          pages: currentDoc.pages,
          is_regeneration: false,
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        const aiMsg = { sender: 'ai', text: data.answer, question: qToSend };
        setChatHistories((prev) => ({
          ...prev,
          [selectedDocIndex]: [...(prev[selectedDocIndex] || []), aiMsg],
        }));
      } else {
        const errorMsg = { sender: 'ai', text: data.detail || 'उत्तर प्राप्त गर्न सकिएन।', question: qToSend };
        setChatHistories((prev) => ({
          ...prev,
          [selectedDocIndex]: [...(prev[selectedDocIndex] || []), errorMsg],
        }));
      }
    } catch (err) {
      const errorMsg = { sender: 'ai', text: 'सर्भरसँग सम्पर्क हुन सकेन।', question: qToSend };
      setChatHistories((prev) => ({
        ...prev,
        [selectedDocIndex]: [...(prev[selectedDocIndex] || []), errorMsg],
      }));
    } finally {
      setAnswering(false);
    }
  };

  const handleRegenerateAnswer = async (msgIndex, questionText) => {
    if (!questionText || !currentDoc || answering) return;

    setAnswering(true);
    try {
      const response = await fetch(`${API_BASE}/api/notices/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: questionText,
          extracted_text: currentDoc.extracted_text,
          pages: currentDoc.pages,
          is_regeneration: true,
        }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        setChatHistories((prev) => {
          const list = [...(prev[selectedDocIndex] || [])];
          list[msgIndex] = { sender: 'ai', text: data.answer, question: questionText };
          return { ...prev, [selectedDocIndex]: list };
        });
      }
    } catch (err) {
      // Keep old message on error
    } finally {
      setAnswering(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-red-700 text-white p-2.5 rounded-xl shadow-xs">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                नेपाली सरकारी सूचना RAG सहायक
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                मुख्यमन्त्री तथा मन्त्रिपरिषद्को कार्यालय, लुम्बिनी प्रदेश — तथ्यपरक सारांश तथा प्रश्नोत्तर प्रणाली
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
        <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-800 flex items-center space-x-2">
              <UploadCloud className="w-5 h-5 text-red-700" />
              <span>सरकारी सूचना PDF अपलोड गर्नुहोस् (एक वा धेरै)</span>
            </h2>
            {files.length > 0 && (
              <span className="text-xs font-semibold bg-red-50 text-red-700 px-3 py-1 rounded-full border border-red-200">
                {files.length} वटा फाइल छनोट गरिएको
              </span>
            )}
          </div>

          {/* Drag & Drop Zone */}
          <div className="border-2 border-dashed border-slate-300 hover:border-red-600 transition-colors rounded-xl p-8 text-center bg-slate-50/50 flex flex-col items-center justify-center relative cursor-pointer">
            <input
              type="file"
              accept=".pdf"
              multiple
              onChange={(e) => handleFilesSelected(Array.from(e.target.files))}
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            />
            <div className="w-14 h-14 bg-red-100 text-red-700 rounded-full flex items-center justify-center mb-3">
              <FileText className="w-7 h-7" />
            </div>
            <p className="text-sm font-semibold text-slate-700">
              सूचनाको PDF फाइलहरू यहाँ तान्नुहोस् वा क्लिक गरेर एकैपटक धेरै फाइल छनोट गर्नुहोस्
            </p>
            <p className="text-xs text-slate-500 mt-1">
              (डिजिटल, स्क्यान गरिएको, वा प्रिती फन्टको सरकारी सूचना — प्रति फाइल अधिकतम १० MB)
            </p>
          </div>

          {/* Selected Files Tray */}
          {files.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">छनोट गरिएका फाइलहरू:</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {files.map((f, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  >
                    <div className="flex items-center space-x-2 truncate">
                      <FileText className="w-4 h-4 text-red-700 shrink-0" />
                      <span className="font-medium text-slate-800 truncate">{f.name}</span>
                      <span className="text-slate-500 shrink-0">({(f.size / 1024).toFixed(1)} KB)</span>
                    </div>
                    <button
                      onClick={() => handleRemoveFile(i)}
                      className="text-slate-500 hover:text-red-700 p-1 rounded-md transition cursor-pointer"
                      title="हटाउनुहोस्"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg flex items-center space-x-2 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-5 flex items-center justify-end">
            <button
              onClick={handleProcessAll}
              disabled={files.length === 0 || loading}
              className="px-6 py-2.5 bg-red-700 hover:bg-red-800 disabled:bg-slate-300 text-white font-semibold rounded-xl text-sm transition-all shadow-xs flex items-center space-x-2 cursor-pointer disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{files.length} वटा सूचना प्रशोधन हुँदैछ...</span>
                </>
              ) : (
                <>
                  <span>{files.length > 1 ? `सबै ${files.length} सूचना विश्लेषण गर्नुहोस्` : 'विश्लेषण र सारांश निकाल्नुहोस्'}</span>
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
              प्रिती फन्ट, स्क्यान गरिएका तालिका र बहु-पृष्ठ कागजातहरूको स्वचालित OCR र विश्लेषण भइरहेको छ।
            </p>
          </div>
        )}

        {/* Multi-Document Results Display */}
        {documents.length > 0 && currentDoc && (
          <div className="space-y-6">
         {/* Document Selector Tabs + New Upload Button */}
            <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs flex items-center space-x-2 overflow-x-auto justify-between">
              <div className="flex items-center space-x-2 overflow-x-auto">
                <div className="flex items-center space-x-1 text-xs font-bold text-slate-500 mr-2 shrink-0">
                  <Layers className="w-4 h-4 text-red-700" />
                  <span>सूचनाहरू:</span>
                </div>
                {documents.map((doc, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      handleStopSpeech();
                      setSelectedDocIndex(idx);
                      setActivePage(1);
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition shrink-0 cursor-pointer ${
                      selectedDocIndex === idx
                        ? 'bg-red-700 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span className="truncate max-w-[200px]">{doc.filename}</span>
                    {doc.success ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <AlertCircle className="w-3 h-3 text-red-300" />
                    )}
                  </button>
                ))}
              </div>

              {/* Start New Upload Button */}
              <button
                type="button"
                onClick={handleResetSession}
                className="px-3.5 py-1.5 bg-slate-50 hover:bg-red-50 hover:text-red-700 hover:border-red-200 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition cursor-pointer shrink-0 ml-3"
                title="सबै खाली गरी नयाँ सूचना अपलोड गर्नुहोस्"
              >
                <Plus className="w-3.5 h-3.5 text-red-700" />
                <span>नयाँ सूचना अपलोड गर्नुहोस्</span>
              </button>
            </div>

            {/* Document Error Display */}
            {!currentDoc.success ? (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-red-700">
                <h4 className="font-bold text-sm">यो सूचना प्रशोधन गर्न सकिएन:</h4>
                <p className="text-xs mt-1">{currentDoc.error}</p>
              </div>
            ) : (
              <>
                {/* Tab Navigation (Summary vs Source) */}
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

                {/* Tab 1: Summary Card */}
                {activeTab === 'summary' && (
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                      <div>
                        <h3 className="font-bold text-slate-900 text-lg">
                          सूचनाको आधिकारिक सारांश
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          स्रोत फाइल: <span className="font-semibold text-slate-800">{currentDoc.filename}</span> ({currentDoc.total_pages} पृष्ठ)
                        </p>
                      </div>

                      {/* Clean Button Group */}
                      <div className="flex items-center space-x-2">
                        {/* Audio / Listen Button */}
                        <div className="flex items-center space-x-1 bg-red-50 border border-red-200 rounded-lg p-0.5">
                          <button
                            type="button"
                            onClick={handleToggleSpeech}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md flex items-center space-x-1.5 transition cursor-pointer ${
                              isPlayingAudio
                                ? 'bg-red-700 text-white'
                                : 'text-red-700 hover:bg-red-100'
                            }`}
                            title={isPlayingAudio ? 'रोक्नुहोस् (Pause/Stop)' : 'सारांश सुन्नुहोस् (Listen)'}
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>{isPlayingAudio ? 'रोक्नुहोस्' : 'सुन्नुहोस्'}</span>
                          </button>
                          {isPlayingAudio && (
                            <button
                              type="button"
                              onClick={handleStopSpeech}
                              className="p-1 text-red-700 hover:bg-red-100 rounded-md transition cursor-pointer"
                              title="बन्द गर्नुहोस् (Stop)"
                            >
                              <Square className="w-3 h-3 fill-current" />
                            </button>
                          )}
                        </div>

                        {/* Download PDF Button */}
                        <button
                          type="button"
                          onClick={handleDownloadPdf}
                          className="px-3 py-1.5 bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition cursor-pointer"
                          title="सारांश PDF डाउनलोड गर्नुहोस्"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>PDF डाउनलोड</span>
                        </button>

                        {/* Copy Button */}
                        <button
                          type="button"
                          onClick={handleCopy}
                          className="px-3 py-1.5 border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition cursor-pointer"
                        >
                          {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                          <span>{copied ? 'प्रतिलिपि भयो' : 'कपी गर्नुहोस्'}</span>
                        </button>

                        {/* Regenerate Summary Button */}
                        <button
                          type="button"
                          onClick={() => {
                            handleStopSpeech();
                            handleRegenerate();
                          }}
                          disabled={regenerating}
                          className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`w-4 h-4 ${regenerating ? 'animate-spin' : ''}`} />
                          <span>{regenerating ? 'पुनः बनाउँदै...' : 'पुनः सारांश गर्नुहोस्'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Summary Text Content */}
                    <div className="bg-slate-50/80 rounded-xl p-6 border border-slate-100">
                      <div className="text-slate-800 leading-relaxed space-y-4 whitespace-pre-wrap text-sm md:text-base">
                        {currentDoc.summary}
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
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                      <div>
                        <h3 className="font-bold text-slate-900 text-lg">मूल पाठ तथा स्रोत प्रमाणीकरण</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          फाइल: <span className="font-semibold text-slate-800">{currentDoc.filename}</span> — सारांशका बुँदाहरू कुन पृष्ठबाट निकालिएका हुन् भनी हेर्नुहोस्।
                        </p>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        {currentDoc.pages.map((p) => (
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

                    {currentDoc.pages.find((p) => p.page === activePage) && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>पृष्ठ {activePage} को निकालिएको पाठ:</span>
                          <span className="bg-slate-100 px-2.5 py-1 rounded-full font-medium">
                            विधि: {currentDoc.pages.find((p) => p.page === activePage).method.toUpperCase()}
                          </span>
                        </div>
                        <div className="bg-slate-900 text-slate-100 p-4 rounded-xl font-mono text-xs leading-relaxed max-h-96 overflow-y-auto whitespace-pre-wrap select-all">
                          {currentDoc.pages.find((p) => p.page === activePage).text}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Interactive Q&A Chat Section */}
                <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
                  <div className="flex items-center space-x-2 border-b border-slate-100 pb-4">
                    <div className="bg-red-100 text-red-700 p-2 rounded-xl">
                      <MessageSquare className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-base">
                        यस सूचना सम्बन्धी प्रश्न सोध्नुहोस् (Interactive Q&A)
                      </h3>
                      <p className="text-xs text-slate-500">
                        सोधिएका प्रश्नको उत्तर यही सूचनाको आधारमा पृष्ठ प्रमाणीकरण सहित दिइनेछ।
                      </p>
                    </div>
                  </div>

                  {/* Suggested Questions */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-500 flex items-center space-x-1">
                      <HelpCircle className="w-3.5 h-3.5 text-red-700" />
                      <span>यस सूचनाबाट सोध्न सकिने मुख्य प्रश्नहरू:</span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(currentDoc.suggested_questions?.length > 0
                        ? currentDoc.suggested_questions
                        : DEFAULT_QUESTIONS
                      ).map((sq, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => handleSendQuestion(sq)}
                          disabled={answering}
                          className="bg-slate-50 hover:bg-red-50 hover:text-red-700 hover:border-red-200 border border-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer disabled:opacity-50"
                        >
                          {sq}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Chat Message History */}
                  {currentChat.length > 0 && (
                    <div className="space-y-3 bg-slate-50/70 p-4 rounded-xl border border-slate-200/60 max-h-96 overflow-y-auto">
                      {currentChat.map((msg, idx) => {
                        const userQ =
                          msg.question ||
                          (idx > 0 && currentChat[idx - 1]?.sender === 'user'
                            ? currentChat[idx - 1].text
                            : '');

                        return (
                          <div
                            key={idx}
                            className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                          >
                            <div
                              className={`max-w-[85%] rounded-2xl p-3.5 text-sm ${
                                msg.sender === 'user'
                                  ? 'bg-red-700 text-white rounded-br-xs'
                                  : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs shadow-xs'
                              }`}
                            >
                              <div className="font-semibold text-xs mb-1 opacity-75">
                                {msg.sender === 'user' ? 'तपाईंको प्रश्न' : 'सूचना सहायक'}
                              </div>
                              <div className="whitespace-pre-wrap leading-relaxed">{msg.text}</div>
                            </div>

                            {/* Action buttons under AI response */}
                            {msg.sender === 'ai' && (
                              <div className="flex items-center space-x-2 mt-1.5 ml-2 text-xs text-slate-500">
                                <button
                                  type="button"
                                  onClick={() => handleRegenerateAnswer(idx, userQ)}
                                  disabled={answering}
                                  className="text-slate-600 hover:text-red-700 flex items-center space-x-1 transition cursor-pointer disabled:opacity-40"
                                  title="पुनः उत्तर लिनुहोस्"
                                >
                                  <RefreshCw className={`w-3 h-3 ${answering ? 'animate-spin' : ''}`} />
                                  <span>पुनः उत्तर लिनुहोस्</span>
                                </button>
                                <span>•</span>
                            <button
                                  type="button"
                                  onClick={() => handleCopyChatAnswer(idx, userQ, msg.text)}
                                  className="text-slate-600 hover:text-slate-900 flex items-center space-x-1 transition cursor-pointer"
                                  title="उत्तर कपी गर्नुहोस्"
                                >
                                  {copiedChatIndex === idx ? (
                                    <>
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                      <span className="text-emerald-600 font-semibold">कपी भयो!</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      <span>कपी</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {answering && (
                        <div className="flex justify-start">
                          <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-xs p-3.5 text-xs text-slate-500 flex items-center space-x-2 shadow-xs">
                            <RefreshCw className="w-4 h-4 animate-spin text-red-700" />
                            <span>सूचनाको अध्ययन गरी उत्तर खोजिँदैछ...</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Question Input Form */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendQuestion();
                    }}
                    className="flex items-center space-x-2"
                  >
                    <input
                      type="text"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="यस सूचना बारे कुनै पनि प्रश्न यहाँ लेख्नुहोस् (उदा: निवेदन कहिलेसम्म दिन सकिन्छ?)..."
                      disabled={answering}
                      className="flex-1 border border-slate-300 focus:border-red-600 focus:ring-1 focus:ring-red-600 rounded-xl px-4 py-2.5 text-sm bg-white outline-none transition"
                    />
                    <button
                      type="submit"
                      disabled={!question.trim() || answering}
                      className="px-5 py-2.5 bg-red-700 hover:bg-red-800 disabled:bg-slate-300 text-white rounded-xl text-sm font-semibold flex items-center space-x-1.5 transition shadow-xs cursor-pointer disabled:cursor-not-allowed"
                    >
                      <span>सोध्नुहोस्</span>
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </section>
              </>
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
