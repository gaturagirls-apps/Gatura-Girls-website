import React, { useState } from 'react';
import { FeaturedVideo } from '../../types';
import { featuredVideosService } from '../../services/firebaseService';
import { extractYouTubeVideoId, getYouTubeThumbnailUrl } from '../../utils/youtube';
import { ConfirmFn, ToastFn, UploadImageFn } from './shared';
import { Film, Plus, Edit, Trash2, Star, Play, Eye, Check, Upload, Loader2, X } from 'lucide-react';

interface VideosTabProps {
  featuredVideos: FeaturedVideo[];
  setFeaturedVideos?: React.Dispatch<React.SetStateAction<FeaturedVideo[]>>;
  uploadImage: UploadImageFn;
  showToast: ToastFn;
  confirmAction: ConfirmFn;
}

export const VideosTab: React.FC<VideosTabProps> = ({
  featuredVideos,
  setFeaturedVideos,
  uploadImage,
  showToast,
  confirmAction,
}) => {
  const [videoForm, setVideoForm] = useState<{
    id?: string;
    title: string;
    youtubeUrl: string;
    description: string;
    featured: boolean;
    order: number;
    thumbnailUrl: string;
  }>({
    title: '',
    youtubeUrl: '',
    description: '',
    featured: false,
    order: featuredVideos.length + 1,
    thumbnailUrl: '',
  });
  const [isEditingVideo, setIsEditingVideo] = useState(false);
  const [isVideoSaving, setIsVideoSaving] = useState(false);
  const [previewVideoId, setPreviewVideoId] = useState<string | null>(null);

  const resetForm = () => {
    setVideoForm({
      title: '',
      youtubeUrl: '',
      description: '',
      featured: false,
      order: featuredVideos.length + 1,
      thumbnailUrl: '',
    });
    setIsEditingVideo(false);
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoForm.title.trim()) {
      showToast('Video title is required.', 'error');
      return;
    }
    const videoId = extractYouTubeVideoId(videoForm.youtubeUrl);
    if (!videoId) {
      showToast('Please enter a valid YouTube video URL or 11-character video ID.', 'error');
      return;
    }
    if (!isEditingVideo && featuredVideos.some((v) => v.videoId === videoId)) {
      showToast(`A video with YouTube ID "${videoId}" already exists in playlist.`, 'error');
      return;
    }

    const orderVal = Number(videoForm.order) > 0 ? Number(videoForm.order) : featuredVideos.length + 1;
    const thumbnailUrl = videoForm.thumbnailUrl.trim() || getYouTubeThumbnailUrl(videoId);
    const formattedUrl = videoForm.youtubeUrl.startsWith('http')
      ? videoForm.youtubeUrl.trim()
      : `https://www.youtube.com/watch?v=${videoId}`;

    const payload = {
      title: videoForm.title.trim(),
      youtubeUrl: formattedUrl,
      videoId,
      description: videoForm.description.trim(),
      featured: videoForm.featured,
      order: orderVal,
      thumbnailUrl,
    };

    setIsVideoSaving(true);
    try {
      if (isEditingVideo && videoForm.id) {
        await featuredVideosService.update(videoForm.id, payload);
        if (setFeaturedVideos) {
          setFeaturedVideos((prev) =>
            prev.map((v) => (v.id === videoForm.id ? { ...v, ...payload } : v))
          );
        }
        showToast('Featured video updated successfully!');
      } else {
        const createdId = await featuredVideosService.create(payload);
        if (setFeaturedVideos) {
          setFeaturedVideos((prev) => [...prev, { id: createdId, ...payload }]);
        }
        showToast('New featured video added to playlist!');
      }
      resetForm();
    } catch (err) {
      console.error('Failed to save featured video:', err);
      showToast('Could not save featured video to Firestore.', 'error');
    } finally {
      setIsVideoSaving(false);
    }
  };

  const handleEditVideo = (video: FeaturedVideo) => {
    setVideoForm({
      id: video.id,
      title: video.title,
      youtubeUrl: video.youtubeUrl || `https://www.youtube.com/watch?v=${video.videoId}`,
      description: video.description || '',
      featured: !!video.featured,
      order: video.order || 1,
      thumbnailUrl: video.thumbnailUrl || '',
    });
    setIsEditingVideo(true);
  };

  const handleDeleteVideo = (id: string, title: string) => {
    confirmAction({
      title: 'Delete Featured Video',
      message: `Are you sure you want to delete "${title}" from featured videos playlist?`,
      actionLabel: 'Yes, Delete Video',
      onConfirm: async () => {
        try {
          await featuredVideosService.delete(id);
          if (setFeaturedVideos) setFeaturedVideos((prev) => prev.filter((v) => v.id !== id));
          if (videoForm.id === id) resetForm();
          showToast('Video removed from playlist.');
        } catch (err) {
          console.error('Failed to delete featured video:', err);
          showToast('Could not delete featured video from Firestore.', 'error');
        }
      },
    });
  };

  const handleClearAll = () => {
    confirmAction({
      title: 'Remove All Featured Videos',
      message: 'Are you sure you want to delete ALL featured videos?',
      actionLabel: 'Yes, Clear All Videos',
      onConfirm: async () => {
        try {
          await featuredVideosService.clearAll();
          if (setFeaturedVideos) setFeaturedVideos([]);
          resetForm();
          showToast('All featured videos cleared.');
        } catch (err) {
          console.error('Error clearing video docs:', err);
          showToast('Failed to clear featured videos.', 'error');
        }
      },
    });
  };

  const sortedVideos = [...featuredVideos].sort((a, b) => {
    if (a.featured && !b.featured) return -1;
    if (!a.featured && b.featured) return 1;
    return (a.order || 0) - (b.order || 0);
  });

  const detectedId = extractYouTubeVideoId(videoForm.youtubeUrl);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 p-6 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-sm text-emerald-700 dark:text-emerald-400 uppercase tracking-wider flex items-center space-x-2">
            <Film className="w-4 h-4" />
            <span>{isEditingVideo ? 'Edit Featured Video' : 'Add Featured Video'}</span>
          </h4>
          {isEditingVideo && (
            <button
              type="button"
              onClick={resetForm}
              className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSaveVideo} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Video Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. School Anthem"
              value={videoForm.title}
              onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              YouTube Video Link or ID *
            </label>
            <input
              type="text"
              required
              placeholder="https://www.youtube.com/watch?v=XXXXXXXX or XXXXXXXX"
              value={videoForm.youtubeUrl}
              onChange={(e) => {
                const val = e.target.value;
                const extracted = extractYouTubeVideoId(val);
                setVideoForm({
                  ...videoForm,
                  youtubeUrl: val,
                  thumbnailUrl:
                    !videoForm.thumbnailUrl && extracted
                      ? getYouTubeThumbnailUrl(extracted)
                      : videoForm.thumbnailUrl,
                });
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />
            {videoForm.youtubeUrl && (
              <div className="mt-1 text-[11px]">
                {detectedId ? (
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center space-x-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>
                      Detected Video ID: <strong>{detectedId}</strong>
                    </span>
                  </span>
                ) : (
                  <span className="text-amber-600 dark:text-amber-400 font-medium">
                    Paste a valid YouTube URL or 11-character video ID.
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Description (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="Short blurb shown under the video title on public site..."
              value={videoForm.description}
              onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Featured</label>
              <button
                type="button"
                onClick={() => setVideoForm({ ...videoForm, featured: !videoForm.featured })}
                className={`w-full px-3 py-2 rounded-xl border flex items-center justify-between text-xs font-bold transition-colors ${
                  videoForm.featured
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-700 dark:text-emerald-400'
                    : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <span className="flex items-center space-x-1.5">
                  <Star className={`w-3.5 h-3.5 ${videoForm.featured ? 'fill-emerald-500' : ''}`} />
                  <span>{videoForm.featured ? 'Featured' : 'Standard'}</span>
                </span>
                {videoForm.featured && <Check className="w-3.5 h-3.5" />}
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Display Order
              </label>
              <input
                type="number"
                min={1}
                value={videoForm.order}
                onChange={(e) =>
                  setVideoForm({ ...videoForm, order: parseInt(e.target.value, 10) || 1 })
                }
                className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Thumbnail Image (Optional)
            </label>
            <div className="flex items-center space-x-2">
              <label className="flex-1 cursor-pointer px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium border border-slate-300 dark:border-slate-700 flex items-center justify-center space-x-2">
                <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Upload File</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file)
                      uploadImage(file, (url) => setVideoForm((prev) => ({ ...prev, thumbnailUrl: url })));
                  }}
                  className="hidden"
                />
              </label>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">OR URL</span>
            </div>

            <input
              type="url"
              placeholder="https://img.youtube.com/vi/..."
              value={videoForm.thumbnailUrl}
              onChange={(e) => setVideoForm({ ...videoForm, thumbnailUrl: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:border-emerald-500 focus:outline-none"
            />

            {(videoForm.thumbnailUrl || detectedId) && (
              <div className="mt-2 h-28 rounded-xl overflow-hidden border border-emerald-500/40 relative bg-slate-900">
                <img
                  src={videoForm.thumbnailUrl || getYouTubeThumbnailUrl(detectedId || '')}
                  alt="Thumbnail preview"
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-1 left-1 px-2 py-0.5 rounded bg-slate-950/80 text-emerald-400 text-[10px] font-bold">
                  Thumbnail Preview
                </span>
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center space-x-2">
            <button
              type="submit"
              disabled={isVideoSaving}
              className="flex-1 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center space-x-2"
            >
              {isVideoSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>{isEditingVideo ? 'Update Video' : 'Save Video'}</span>
                </>
              )}
            </button>

            {detectedId && (
              <button
                type="button"
                onClick={() => setPreviewVideoId(detectedId)}
                className="px-4 py-3 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center space-x-1.5"
              >
                <Eye className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Preview</span>
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="lg:col-span-7 space-y-3 max-h-[620px] overflow-y-auto pr-1">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">
            Playlist Videos ({sortedVideos.length})
          </h4>
          {sortedVideos.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white text-[11px] font-bold transition-colors flex items-center space-x-1 border border-red-500/30"
            >
              <Trash2 className="w-3 h-3" />
              <span>Remove All</span>
            </button>
          )}
        </div>

        {sortedVideos.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-800 space-y-2">
            <Film className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
              No featured videos added yet.
            </p>
          </div>
        ) : (
          sortedVideos.map((video) => (
            <div
              key={video.id}
              className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            >
              <div className="flex items-start space-x-3 min-w-0 flex-1">
                <div
                  className="relative w-28 h-16 rounded-xl overflow-hidden bg-slate-900 border border-slate-300 dark:border-slate-800 shrink-0 group cursor-pointer"
                  onClick={() => setPreviewVideoId(video.videoId)}
                >
                  <img
                    src={video.thumbnailUrl || getYouTubeThumbnailUrl(video.videoId)}
                    alt={video.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-slate-950/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Play className="w-6 h-6 text-emerald-400 fill-current" />
                  </div>
                </div>
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center space-x-2">
                    {video.featured && (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[10px] font-black uppercase inline-flex items-center space-x-1">
                        <Star className="w-3 h-3 fill-current" />
                        <span>Featured</span>
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold">
                      #{video.order || 1}
                    </span>
                  </div>
                  <h5 className="text-xs font-bold truncate text-slate-900 dark:text-white">
                    {video.title}
                  </h5>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                    {video.description || 'No description'}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-1.5 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => setPreviewVideoId(video.videoId)}
                  className="p-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-emerald-600 text-slate-700 dark:text-slate-300 hover:text-white transition-colors"
                  title="Preview Video"
                >
                  <Play className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleEditVideo(video)}
                  className="p-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-emerald-600 text-slate-700 dark:text-slate-300 hover:text-white transition-colors"
                  title="Edit Video"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteVideo(video.id, video.title)}
                  className="p-2 rounded-xl bg-red-500/15 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white transition-colors"
                  title="Delete Video"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {previewVideoId && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="max-w-3xl w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-3xl p-4 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Film className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Video Player Preview
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setPreviewVideoId(null)}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="w-full aspect-video rounded-2xl overflow-hidden bg-slate-950 border border-slate-300 dark:border-slate-800">
              <iframe
                width="100%"
                height="100%"
                src={`https://www.youtube.com/embed/${previewVideoId}?autoplay=1`}
                title="YouTube Video Preview"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
