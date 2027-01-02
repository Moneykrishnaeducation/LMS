import React, { useState, useRef, useEffect } from 'react';
import { 
  Video, 
  FileText, 
  Presentation, 
  HelpCircle, 
  UploadCloud, 
  Trash2, 
  Loader2, 
  Paperclip, 
  Link as LinkIcon,
  PlayCircle,
  Eye,
  AlertCircle,
  X
} from 'lucide-react';
import { api } from '../../services/api';
import { CourseLesson } from '../../types';
import { formatClockDuration, isDirectVideoUrl, probeVideoDuration } from '../../utils/duration';

function getYouTubeEmbedUrl(url?: string): string | null {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return match ? `https://www.youtube.com/embed/${match[1]}?rel=0` : null;
}

interface LessonMediaUploaderProps {
  lesson: CourseLesson;
  onUpdate: (updates: Partial<CourseLesson>) => void;
  onDelete: () => void;
  readOnly?: boolean;
}

export const LessonMediaUploader: React.FC<LessonMediaUploaderProps> = ({
  lesson,
  onUpdate,
  onDelete,
  readOnly = false,
}) => {
  const [uploadingField, setUploadingField] = useState<'video' | 'pdf' | 'ppt' | 'attachment' | null>(null);
  const [uploadProgressMsg, setUploadProgressMsg] = useState<string>('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const videoInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const pptInputRef = useRef<HTMLInputElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'video' | 'pdf' | 'ppt' | 'attachment'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingField(field);
    setUploadProgressMsg(`Uploading ${file.name}...`);
    setUploadError(null);

    try {
      const [res, detectedSeconds] = await Promise.all([
        api.uploadFile(file),
        field === 'video' ? probeVideoDuration(file) : Promise.resolve(null),
      ]);
      if (res && res.url) {
        if (field === 'video') {
          onUpdate({
            video_url: res.url,
            lesson_type: 'video',
            ...(detectedSeconds && detectedSeconds > 0 ? { duration_seconds: detectedSeconds } : {}),
          });
        } else if (field === 'pdf') {
          onUpdate({
            attachment_url: res.url,
            video_url: res.url,
            lesson_type: 'pdf',
          });
        } else if (field === 'ppt') {
          onUpdate({
            attachment_url: res.url,
            lesson_type: 'ppt',
          });
        } else if (field === 'attachment') {
          onUpdate({
            attachment_url: res.url,
          });
        }
      }
    } catch (err: any) {
      console.error('File upload failed:', err);
      const message =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        'Upload failed. Please ensure the file size is within bounds and try again.';
      setUploadError(message);
    } finally {
      setUploadingField(null);
      setUploadProgressMsg('');
      if (e.target) e.target.value = '';
    }
  };

  const getFormatBadge = (type: string) => {
    switch (type) {
      case 'pdf':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
            <FileText className="w-3 h-3 text-rose-500" />
            <span>PDF Document</span>
          </span>
        );
      case 'ppt':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
            <Presentation className="w-3 h-3 text-amber-600" />
            <span>PPT Slide Deck</span>
          </span>
        );
      case 'quiz':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200 text-[10px] font-bold">
            <HelpCircle className="w-3 h-3 text-teal-600" aria-hidden="true" />
            <span>Quiz Assessment</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
            <Video className="w-3 h-3 text-emerald-600" />
            <span>Video Lecture</span>
          </span>
        );
    }
  };

  const currentType = lesson.lesson_type || 'video';
  const [showVideoPlayer, setShowVideoPlayer] = useState(false);

  // Sync actual metadata duration for direct video URLs if duration is unset or legacy default 600s
  useEffect(() => {
    if (readOnly || currentType !== 'video' || !lesson.video_url) return;
    if (!isDirectVideoUrl(lesson.video_url)) return;
    if (lesson.duration_seconds && lesson.duration_seconds !== 600) return;

    let cancelled = false;
    probeVideoDuration(lesson.video_url).then((secs) => {
      if (!cancelled && secs && secs > 0 && secs !== lesson.duration_seconds) {
        onUpdate({ duration_seconds: secs });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [lesson.video_url, currentType, readOnly]);

  if (readOnly) {
    const formattedClock = formatClockDuration(lesson.duration_seconds);
    const pdfHref = lesson.attachment_url || lesson.video_url;

    return (
      <div className="bg-slate-50/80 rounded-2xl border border-slate-200/90 p-4 text-xs space-y-3 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <div className="p-1.5 rounded-lg bg-white border border-slate-200 shrink-0">
              {currentType === 'pdf' ? (
                <FileText className="w-4 h-4 text-rose-500" />
              ) : currentType === 'ppt' ? (
                <Presentation className="w-4 h-4 text-amber-600" />
              ) : currentType === 'quiz' ? (
                <HelpCircle className="w-4 h-4 text-teal-600" aria-hidden="true" />
              ) : (
                <Video className="w-4 h-4 text-emerald-600" />
              )}
            </div>
            <span className="font-bold text-slate-900 truncate">{lesson.title || 'Untitled Lesson'}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {getFormatBadge(currentType)}
            <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-bold text-slate-700 text-[11px] font-mono">
              {(lesson.duration_seconds || 0) > 0 ? formattedClock : 'Self-paced'}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 space-y-2.5">
          {currentType === 'video' && (
            <div className="space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Lecture Video</span>
                </span>
                {lesson.video_url ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowVideoPlayer((prev) => !prev)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <PlayCircle className="w-3.5 h-3.5" />
                      <span>{showVideoPlayer ? 'Hide Video' : 'Watch Video'}</span>
                    </button>
                    <a
                      href={lesson.video_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Open Source</span>
                    </a>
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-400 italic">No video uploaded by Admin yet</span>
                )}
              </div>

              {showVideoPlayer && lesson.video_url && (
                <div className="max-w-lg aspect-video rounded-xl overflow-hidden bg-black border border-slate-200">
                  {getYouTubeEmbedUrl(lesson.video_url) ? (
                    <iframe
                      src={getYouTubeEmbedUrl(lesson.video_url)!}
                      title={lesson.title || 'Lecture Video'}
                      className="w-full h-full border-0"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  ) : (
                    <video src={lesson.video_url} controls className="w-full h-full object-contain" />
                  )}
                </div>
              )}

              {lesson.attachment_url && (
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Paperclip className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="text-[11px] text-slate-600 font-medium truncate">
                      Attached Resource: {lesson.attachment_url.split('/').pop()}
                    </span>
                  </div>
                  <a
                    href={lesson.attachment_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 shrink-0"
                  >
                    <Eye className="w-3 h-3" />
                    <span>View File</span>
                  </a>
                </div>
              )}
            </div>
          )}

          {currentType === 'pdf' && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-rose-500" />
                <span>PDF Document Lecture</span>
              </span>
              {pdfHref ? (
                <a
                  href={pdfHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View PDF</span>
                </a>
              ) : (
                <span className="text-[11px] text-slate-400 italic">No PDF uploaded by Admin yet</span>
              )}
            </div>
          )}

          {currentType === 'ppt' && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Presentation className="w-3.5 h-3.5 text-amber-600" />
                <span>PowerPoint Presentation</span>
              </span>
              {lesson.attachment_url ? (
                <a
                  href={lesson.attachment_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View / Download Slides</span>
                </a>
              ) : (
                <span className="text-[11px] text-slate-400 italic">No slide deck uploaded by Admin yet</span>
              )}
            </div>
          )}

          {currentType !== 'video' && currentType !== 'pdf' && currentType !== 'ppt' && (
            <div className="text-[11px] text-slate-500">
              {lesson.description || 'View-only lesson content'}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10px] font-bold">
          {lesson.is_preview && (
            <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
              Free Preview
            </span>
          )}
          <span className={`px-2 py-0.5 rounded-md border ${
            lesson.is_published
              ? 'bg-slate-100 text-slate-700 border-slate-200'
              : 'bg-amber-50 text-amber-700 border-amber-200'
          }`}>
            {lesson.is_published ? 'Published' : 'Draft'}
          </span>
          {lesson.is_downloadable && (
            <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200">
              Downloadable Resource
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-50/80 rounded-2xl border border-slate-200/90 p-4 text-xs space-y-3.5 transition-all hover:bg-slate-50 shadow-2xs">
      {/* Hidden File Inputs */}
      <input
        type="file"
        ref={videoInputRef}
        onChange={(e) => handleFileUpload(e, 'video')}
        accept="video/mp4,video/webm,video/ogg,video/quicktime,.mp4,.webm,.mov,.mkv"
        className="hidden"
      />
      <input
        type="file"
        ref={pdfInputRef}
        onChange={(e) => handleFileUpload(e, 'pdf')}
        accept="application/pdf,.pdf"
        className="hidden"
      />
      <input
        type="file"
        ref={pptInputRef}
        onChange={(e) => handleFileUpload(e, 'ppt')}
        accept=".ppt,.pptx,.pps,.odp,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        className="hidden"
      />
      <input
        type="file"
        ref={attachmentInputRef}
        onChange={(e) => handleFileUpload(e, 'attachment')}
        accept=".pdf,.ppt,.pptx,.zip,.rar,.doc,.docx"
        className="hidden"
      />

      {/* Row 1: Header with Title, Type pills, Duration, Delete */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div className="p-1.5 rounded-lg bg-white border border-slate-200 shrink-0">
            {currentType === 'pdf' ? (
              <FileText className="w-4 h-4 text-rose-500" />
            ) : currentType === 'ppt' ? (
              <Presentation className="w-4 h-4 text-amber-600" />
            ) : currentType === 'quiz' ? (
              <HelpCircle className="w-4 h-4 text-teal-600" aria-hidden="true" />
            ) : (
              <Video className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            )}
          </div>
          <input
            type="text"
            aria-label="Lesson title"
            value={lesson.title}
            onChange={(e) => onUpdate({ title: e.target.value })}
            className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 font-bold text-slate-800 outline-none flex-1 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 text-xs shadow-2xs"
            placeholder="Lesson / Lecture Title..."
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Format selector buttons */}
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-0.5 shadow-2xs">
            <button
              type="button"
              aria-pressed={currentType === 'video'}
              onClick={() => onUpdate({ lesson_type: 'video' })}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors ${
                currentType === 'video'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Video Lecture"
            >
              <Video className="w-3 h-3" aria-hidden="true" />
              <span>Video</span>
            </button>
            <button
              type="button"
              aria-pressed={currentType === 'pdf'}
              onClick={() => onUpdate({ lesson_type: 'pdf' })}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors ${
                currentType === 'pdf'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
              title="PDF Document"
            >
              <FileText className="w-3 h-3" aria-hidden="true" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              aria-pressed={currentType === 'ppt'}
              onClick={() => onUpdate({ lesson_type: 'ppt' })}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors ${
                currentType === 'ppt'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
              title="PPT Presentation"
            >
              <Presentation className="w-3 h-3" aria-hidden="true" />
              <span>PPT</span>
            </button>
          </div>

          {/* Duration (Minutes : Seconds) */}
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl px-2 py-1 shadow-2xs" title="Video duration (min:sec)">
            <input
              type="number"
              min="0"
              value={Math.floor((lesson.duration_seconds || 0) / 60)}
              onChange={(e) => {
                const mins = Math.max(0, parseInt(e.target.value, 10) || 0);
                const secs = (lesson.duration_seconds || 0) % 60;
                onUpdate({ duration_seconds: mins * 60 + secs });
              }}
              className="w-9 text-center font-bold text-slate-800 outline-none text-xs font-mono"
              aria-label="Minutes"
            />
            <span className="text-[11px] font-bold text-slate-400">:</span>
            <input
              type="number"
              min="0"
              max="59"
              value={String((lesson.duration_seconds || 0) % 60).padStart(2, '0')}
              onChange={(e) => {
                const mins = Math.floor((lesson.duration_seconds || 0) / 60);
                const secs = Math.min(59, Math.max(0, parseInt(e.target.value, 10) || 0));
                onUpdate({ duration_seconds: mins * 60 + secs });
              }}
              className="w-8 text-center font-bold text-slate-800 outline-none text-xs font-mono"
              aria-label="Seconds"
            />
            <span className="text-[10px] text-slate-400 font-medium pr-0.5">m:s</span>
          </div>

          {/* Delete Button */}
          <button
            type="button"
            onClick={onDelete}
            aria-label="Delete lesson"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            title="Delete Lesson"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Row 2: Media Upload Area (Dynamic based on format) */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 space-y-3">
        {/* Inline upload error banner */}
        {uploadError && (
          <div
            role="alert"
            className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium lms-fade-in"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{uploadError}</span>
            </div>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              aria-label="Dismiss upload error"
              className="p-0.5 rounded text-rose-500 hover:text-rose-800 hover:bg-rose-100 transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Uploading progress indicator */}
        {uploadingField && (
          <div role="status" className="flex items-center gap-2 p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold animate-pulse">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>{uploadProgressMsg || 'Uploading media file to server...'}</span>
          </div>
        )}

        {/* Video Format Upload Area */}
        {currentType === 'video' && (
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-emerald-600" />
                <span>Video Source (File Upload or Stream URL)</span>
              </span>

              {/* Upload Video Button */}
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                disabled={uploadingField === 'video'}
                className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-50 self-start sm:self-auto cursor-pointer"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Upload Video (.mp4, .webm)</span>
              </button>
            </div>

            {/* Video URL Input */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  aria-label="Video stream URL"
                  value={lesson.video_url || ''}
                  onChange={(e) => onUpdate({ video_url: e.target.value })}
                  placeholder="Paste direct MP4, WebM, or YouTube / Vimeo URL..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-emerald-500 outline-none font-mono"
                />
                <LinkIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
              </div>
              {lesson.video_url && (
                <a
                  href={lesson.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 shrink-0"
                  title="Test Video Stream"
                >
                  <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Preview</span>
                </a>
              )}
            </div>

            {/* Optional Companion Slide Deck / PDF */}
            <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[11px] text-slate-600 font-medium">
                  {lesson.attachment_url
                    ? `Attached Resource: ${lesson.attachment_url.split('/').pop()}`
                    : 'Attach companion PPT slides or PDF summary'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => attachmentInputRef.current?.click()}
                  disabled={uploadingField === 'attachment'}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <UploadCloud className="w-3 h-3" />
                  <span>{lesson.attachment_url ? 'Replace File' : 'Attach PDF / PPT'}</span>
                </button>
                {lesson.attachment_url && (
                  <button
                    type="button"
                    onClick={() => onUpdate({ attachment_url: undefined })}
                    aria-label="Remove attachment"
                    className="p-1 text-slate-400 hover:text-rose-500 text-[11px] cursor-pointer"
                    title="Remove attachment"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* PDF Format Upload Area */}
        {currentType === 'pdf' && (
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-rose-500" />
                <span>PDF Document Lecture (File Upload or URL)</span>
              </span>

              {/* Upload PDF Button */}
              <button
                type="button"
                onClick={() => pdfInputRef.current?.click()}
                disabled={uploadingField === 'pdf'}
                className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-50 self-start sm:self-auto cursor-pointer"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Upload PDF Document (.pdf)</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  aria-label="PDF document URL"
                  value={lesson.attachment_url || lesson.video_url || ''}
                  onChange={(e) =>
                    onUpdate({
                      attachment_url: e.target.value,
                      video_url: e.target.value,
                    })
                  }
                  placeholder="Paste direct PDF document URL..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-rose-500 outline-none font-mono"
                />
                <LinkIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
              </div>
              {(lesson.attachment_url || lesson.video_url) && (
                <a
                  href={lesson.attachment_url || lesson.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 shrink-0"
                  title="View PDF"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View PDF</span>
                </a>
              )}
            </div>
          </div>
        )}

        {/* PPT Format Upload Area */}
        {currentType === 'ppt' && (
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Presentation className="w-3.5 h-3.5 text-amber-600" />
                <span>PowerPoint Presentation (.ppt / .pptx)</span>
              </span>

              {/* Upload PPT Button */}
              <button
                type="button"
                onClick={() => pptInputRef.current?.click()}
                disabled={uploadingField === 'ppt'}
                className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-50 self-start sm:self-auto cursor-pointer"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Upload PPT / PPTX Slides</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  aria-label="PowerPoint presentation URL"
                  value={lesson.attachment_url || ''}
                  onChange={(e) => onUpdate({ attachment_url: e.target.value })}
                  placeholder="Paste direct PowerPoint presentation or slide deck URL..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-amber-500 outline-none font-mono"
                />
                <LinkIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
              </div>
              {lesson.attachment_url && (
                <a
                  href={lesson.attachment_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-bold flex items-center gap-1 shrink-0"
                  title="Download Slides"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Download Deck</span>
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Row 3: Flags (Free Preview, Published, Downloadable) */}
      <div className="flex flex-wrap items-center gap-4 pt-1">
        <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 font-medium">
          <input
            type="checkbox"
            checked={lesson.is_preview}
            onChange={(e) => onUpdate({ is_preview: e.target.checked })}
            className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
          />
          <span>Allow Free Preview</span>
        </label>

        <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 font-medium">
          <input
            type="checkbox"
            checked={lesson.is_published}
            onChange={(e) => onUpdate({ is_published: e.target.checked })}
            className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
          />
          <span>Published</span>
        </label>

        <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 font-medium">
          <input
            type="checkbox"
            checked={lesson.is_downloadable}
            onChange={(e) => onUpdate({ is_downloadable: e.target.checked })}
            className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
          />
          <span>Allow Resource Download</span>
        </label>
      </div>
    </div>
  );
};
