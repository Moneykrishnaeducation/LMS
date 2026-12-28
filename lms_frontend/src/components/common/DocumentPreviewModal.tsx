import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  FileText,
  FileSpreadsheet,
  File,
  Eye,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Copy,
  Check,
  AlertCircle,
  Clock,
  Sparkles
} from 'lucide-react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { useFocusTrap } from '../../hooks/useFocusTrap';

export interface DocumentPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  fileUrl: string;
  fileName?: string;
  fileSize?: number | string;
  title?: string;
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  isOpen,
  onClose,
  fileUrl,
  fileName,
  fileSize,
  title
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imageZoom, setImageZoom] = useState(1);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loadingText, setLoadingText] = useState(false);
  const [activeOfficeTab, setActiveOfficeTab] = useState<'info' | 'google' | 'office'>('info');
  const [iframeError, setIframeError] = useState(false);

  // Normalize file URL for proxying and same-origin framing
  const normalizedFileUrl = React.useMemo(() => {
    if (!fileUrl) return '';
    // If URL points to localhost:8000/media, convert to relative /media to leverage local proxy
    if (fileUrl.includes(':8000/media/')) {
      return fileUrl.substring(fileUrl.indexOf('/media/'));
    }
    if (fileUrl.includes(':5173/media/')) {
      return fileUrl.substring(fileUrl.indexOf('/media/'));
    }
    return fileUrl;
  }, [fileUrl]);

  // Derive file name from URL if not provided
  const derivedName = fileName || normalizedFileUrl.split('/').pop()?.split('?')[0] || 'deliverable-document';
  const cleanExt = (derivedName.split('.').pop() || '').toLowerCase();

  // Determine file type category
  const isPdf = cleanExt === 'pdf';
  const isImage = ['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif', 'bmp'].includes(cleanExt);
  const isWord = ['doc', 'docx', 'odt'].includes(cleanExt);
  const isExcel = ['xls', 'xlsx', 'csv', 'tsv'].includes(cleanExt);
  const isPpt = ['ppt', 'pptx'].includes(cleanExt);
  const isText = ['txt', 'csv', 'json', 'md', 'log', 'xml', 'js', 'ts', 'py', 'html', 'css'].includes(cleanExt);
  const isWebLink = !isPdf && !isImage && !isWord && !isExcel && !isPpt && !isText && (fileUrl.startsWith('http://') || fileUrl.startsWith('https://'));

  // Normalize file URL for absolute addressing
  const getAbsoluteUrl = (url: string) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`;
  };

  const absoluteUrl = getAbsoluteUrl(normalizedFileUrl);

  // Close on Escape key & trap focus within modal
  const isModalActive = isOpen && Boolean(fileUrl);
  useEscapeKey(isModalActive, onClose);
  const modalRef = useFocusTrap<HTMLDivElement>(isModalActive);

  // Reset state when fileUrl or isOpen changes
  useEffect(() => {
    if (isOpen) {
      setImageZoom(1);
      setIframeError(false);
      setTextContent(null);

      // If text/csv file, load text preview
      if (isText && fileUrl) {
        setLoadingText(true);
        fetch(fileUrl)
          .then((res) => {
            if (res.ok) return res.text();
            throw new Error('Unable to read text');
          })
          .then((txt) => setTextContent(txt.slice(0, 100000))) // Limit to first 100KB for safety
          .catch(() => setTextContent(null))
          .finally(() => setLoadingText(false));
      }
    }
  }, [isOpen, fileUrl, isText]);

  if (!isOpen || !fileUrl) return null;

  // Format File Size
  const formatSize = (bytes?: number | string) => {
    if (!bytes) return null;
    const num = Number(bytes);
    if (isNaN(num) || num <= 0) return null;
    if (num < 1024) return `${num} B`;
    if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
    return `${(num / (1024 * 1024)).toFixed(2)} MB`;
  };

  // Copy link to clipboard
  const handleCopyLink = () => {
    navigator.clipboard.writeText(absoluteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Type metadata
  const getTypeMeta = () => {
    if (isPdf) {
      return {
        label: 'PDF Document',
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
        icon: <FileText className="w-4 h-4 text-rose-600" />
      };
    }
    if (isWord) {
      return {
        label: 'Microsoft Word Document',
        badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
        icon: <File className="w-4 h-4 text-blue-600" />
      };
    }
    if (isExcel) {
      return {
        label: cleanExt === 'csv' ? 'CSV Spreadsheet' : 'Microsoft Excel Spreadsheet',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        icon: <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
      };
    }
    if (isPpt) {
      return {
        label: 'PowerPoint Presentation',
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
        icon: <File className="w-4 h-4 text-amber-600" />
      };
    }
    if (isImage) {
      return {
        label: 'Image Asset',
        badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
        icon: <Eye className="w-4 h-4 text-purple-600" />
      };
    }
    return {
      label: `${cleanExt.toUpperCase() || 'DOCUMENT'} File`,
      badgeClass: 'bg-slate-50 text-slate-700 border-slate-200',
      icon: <File className="w-4 h-4 text-slate-600" />
    };
  };

  const meta = getTypeMeta();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title || derivedName}
        className={`bg-white rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden transition-all duration-200 ${
          isFullscreen
            ? 'w-full h-full max-w-none rounded-none'
            : 'w-full max-w-5xl h-[88vh] max-h-[900px]'
        }`}
      >
        {/* Top Header Bar */}
        <div className="px-5 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200">
              {meta.icon}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase ${meta.badgeClass}`}>
                  {meta.label}
                </span>
                {formatSize(fileSize) && (
                  <span className="text-[10px] font-semibold text-slate-400">
                    {formatSize(fileSize)}
                  </span>
                )}
              </div>
              <h3 className="font-bold text-slate-900 text-xs sm:text-sm truncate mt-0.5">
                {title || derivedName}
              </h3>
            </div>
          </div>

          {/* Action Tools */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Copy Link */}
            <button
              onClick={handleCopyLink}
              title="Copy file link"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            </button>

            {/* Open Raw in New Tab */}
            <a
              href={fileUrl}
              target="_blank"
              rel="noreferrer"
              title="Open raw document in new window"
              className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
            </a>

            {/* Direct Download */}
            <a
              href={fileUrl}
              download={derivedName}
              title="Download Document"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download</span>
            </a>

            {/* Fullscreen Toggle */}
            <button
              onClick={() => setIsFullscreen(!isFullscreen)}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Viewer'}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              title="Close Viewer (Esc)"
              aria-label="Close document preview"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Main Viewport */}
        <div className="flex-1 bg-slate-900/5 overflow-hidden relative flex flex-col">
          {/* ========================================================================= */}
          {/* 1. PDF VIEWER: Native in-browser PDF Reader                              */}
          {/* ========================================================================= */}
          {isPdf ? (
            <div className="w-full h-full flex flex-col">
              {!iframeError ? (
                <object
                  data={`${normalizedFileUrl}#toolbar=1&navpanes=1&scrollbar=1`}
                  type="application/pdf"
                  className="w-full h-full border-0 bg-slate-100"
                >
                  <iframe
                    src={`${normalizedFileUrl}#toolbar=1&navpanes=1&scrollbar=1`}
                    title={derivedName}
                    onError={() => setIframeError(true)}
                    className="w-full h-full border-0 bg-slate-100"
                  />
                </object>
              ) : (
                <div className="m-auto text-center p-8 bg-white rounded-3xl border border-slate-200 shadow-sm max-w-md space-y-3">
                  <FileText className="w-12 h-12 text-rose-500 mx-auto" />
                  <h4 className="font-bold text-slate-800 text-sm">Inline Preview Not Available</h4>
                  <p className="text-xs text-slate-500">
                    Your browser or environment prefers viewing this PDF directly.
                  </p>
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <a
                      href={normalizedFileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-colors inline-flex items-center gap-2"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open PDF in New Window</span>
                    </a>
                  </div>
                </div>
              )}
            </div>
          ) : isWebLink ? (
            /* ========================================================================= */
            /* 1b. WEB / REPOSITORY LINK                                                 */
            /* ========================================================================= */
            <div className="w-full h-full flex items-center justify-center p-6 bg-slate-50">
              <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 shadow-sm text-center space-y-5">
                <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center mx-auto">
                  <ExternalLink className="w-8 h-8" />
                </div>
                <div>
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-bold border uppercase bg-indigo-50 text-indigo-700 border-indigo-200">
                    External Project / Repository Link
                  </span>
                  <h4 className="font-bold text-slate-900 text-base break-all mt-2">{fileUrl}</h4>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  External web links and repository URLs cannot be embedded inside frames due to provider security policies. Click below to launch in a new window.
                </p>
                <div className="pt-2">
                  <a
                    href={fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-200 transition-all inline-flex items-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Launch Link in New Window</span>
                  </a>
                </div>
              </div>
            </div>
          ) : /* ========================================================================= */
          /* 2. IMAGE VIEWER: Zoomable Image Container                                */
          /* ========================================================================= */
          isImage ? (
            <div className="w-full h-full flex flex-col">
              {/* Floating Zoom Controls */}
              <div className="absolute top-4 right-4 z-10 bg-white/90 backdrop-blur-md rounded-2xl shadow-md border border-slate-200/80 p-1.5 flex items-center gap-1">
                <button
                  onClick={() => setImageZoom(prev => Math.min(prev + 0.25, 3))}
                  title="Zoom In"
                  className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setImageZoom(prev => Math.max(prev - 0.25, 0.5))}
                  title="Zoom Out"
                  className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setImageZoom(1)}
                  title="Reset Zoom"
                  className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <span className="text-[11px] font-mono font-bold text-slate-700 px-2">
                  {Math.round(imageZoom * 100)}%
                </span>
              </div>

              <div className="flex-1 overflow-auto flex items-center justify-center p-6 bg-slate-900/5">
                <img
                  src={fileUrl}
                  alt={derivedName}
                  style={{ transform: `scale(${imageZoom})`, transformOrigin: 'center center' }}
                  className="max-h-full max-w-full object-contain rounded-xl shadow-lg transition-transform duration-150"
                />
              </div>
            </div>
          ) : /* ========================================================================= */
          /* 3. TEXT / CSV VIEWER                                                     */
          /* ========================================================================= */
          isText && textContent !== null ? (
            <div className="w-full h-full flex flex-col p-4 sm:p-6 overflow-hidden">
              <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-auto p-4 font-mono text-xs text-slate-800 leading-relaxed">
                {cleanExt === 'csv' ? (
                  /* Render CSV rows cleanly */
                  <table className="w-full text-left border-collapse">
                    <tbody>
                      {textContent
                        .split('\n')
                        .filter(r => r.trim())
                        .map((row, rowIdx) => (
                          <tr
                            key={rowIdx}
                            className={rowIdx === 0 ? 'bg-slate-100 font-bold border-b' : 'border-b border-slate-100 hover:bg-slate-50'}
                          >
                            {row.split(',').map((cell, cellIdx) => (
                              <td key={cellIdx} className="px-3 py-2 border-r border-slate-100 whitespace-nowrap">
                                {cell.replace(/(^"|"$)/g, '')}
                              </td>
                            ))}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                ) : (
                  <pre className="whitespace-pre-wrap">{textContent}</pre>
                )}
              </div>
            </div>
          ) : /* ========================================================================= */
          /* 4. OFFICE DOCUMENTS: Word (.docx), Excel (.xlsx), PowerPoint (.pptx)     */
          /* ========================================================================= */
          isWord || isExcel || isPpt ? (
            <div className="w-full h-full flex flex-col bg-slate-50">
              {/* Office View Tabs */}
              <div className="px-6 pt-4 pb-2 border-b border-slate-200 bg-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveOfficeTab('info')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      activeOfficeTab === 'info'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    Document Overview & Download
                  </button>
                  <button
                    onClick={() => setActiveOfficeTab('google')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      activeOfficeTab === 'google'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    Google Cloud Viewer
                  </button>
                  <button
                    onClick={() => setActiveOfficeTab('office')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      activeOfficeTab === 'office'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    Office 365 Web Viewer
                  </button>
                </div>
              </div>

              {/* Tab 1: Overview & Action Cards */}
              {activeOfficeTab === 'info' && (
                <div className="flex-1 overflow-y-auto p-6 flex items-center justify-center">
                  <div className="max-w-xl w-full bg-white rounded-3xl border border-slate-200 p-8 shadow-sm text-center space-y-6">
                    {/* Big Document Icon */}
                    <div
                      className={`w-20 h-20 rounded-3xl flex items-center justify-center mx-auto shadow-md ${
                        isWord
                          ? 'bg-blue-50 text-blue-600 border border-blue-200'
                          : isExcel
                          ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                          : 'bg-amber-50 text-amber-600 border border-amber-200'
                      }`}
                    >
                      {isWord ? (
                        <File className="w-10 h-10" />
                      ) : isExcel ? (
                        <FileSpreadsheet className="w-10 h-10" />
                      ) : (
                        <FileText className="w-10 h-10" />
                      )}
                    </div>

                    <div className="space-y-1">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase border ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      <h4 className="text-lg font-black text-slate-900 tracking-tight pt-2 break-all">
                        {derivedName}
                      </h4>
                      {formatSize(fileSize) && (
                        <p className="text-xs text-slate-400 font-medium">
                          File Size: <strong className="text-slate-700">{formatSize(fileSize)}</strong>
                        </p>
                      )}
                    </div>

                    {/* Feature description */}
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                      {isWord
                        ? 'This is a Microsoft Word document (.docx/.doc). You can open it directly in desktop Microsoft Word, LibreOffice, or download it to evaluate code and deliverables.'
                        : isExcel
                        ? 'This is an Excel spreadsheet (.xlsx/.xls). You can open it in Microsoft Excel, Google Sheets, or view it via cloud viewers.'
                        : 'This document deliverable is ready to open in your system presentation application or download.'}
                    </p>

                    {/* Action Buttons */}
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                      <a
                        href={fileUrl}
                        download={derivedName}
                        className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download {cleanExt.toUpperCase()} File</span>
                      </a>

                      <a
                        href={fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>Open in New Browser Window</span>
                      </a>
                    </div>

                    <div className="pt-2 text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Click the tabs above to attempt live rendering via Google or Office 365 cloud viewers.</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Google Docs Online Viewer */}
              {activeOfficeTab === 'google' && (
                <div className="flex-1 w-full h-full relative">
                  <iframe
                    src={`https://docs.google.com/viewer?url=${encodeURIComponent(absoluteUrl)}&embedded=true`}
                    title="Google Docs Cloud Viewer"
                    className="w-full h-full border-0 bg-white"
                  />
                </div>
              )}

              {/* Tab 3: Office 365 Online Viewer */}
              {activeOfficeTab === 'office' && (
                <div className="flex-1 w-full h-full relative">
                  <iframe
                    src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(absoluteUrl)}`}
                    title="Office Online Cloud Viewer"
                    className="w-full h-full border-0 bg-white"
                  />
                </div>
              )}
            </div>
          ) : (
            /* ========================================================================= */
            /* 5. GENERIC FILE FALLBACK (ZIP, RAR, etc.)                                 */
            /* ========================================================================= */
            <div className="w-full h-full flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 shadow-sm text-center space-y-5">
                <div className="w-16 h-16 rounded-2xl bg-purple-50 text-purple-600 border border-purple-200 flex items-center justify-center mx-auto">
                  <File className="w-8 h-8" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-base break-all">{derivedName}</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    {formatSize(fileSize) || 'Binary package archive'}
                  </p>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  This deliverable package can be downloaded directly to inspect source code, configuration files, and dependencies.
                </p>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <a
                    href={fileUrl}
                    download={derivedName}
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-200 transition-all inline-flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Package File</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DocumentPreviewModal;
