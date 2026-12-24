// Ready-made cover pictures for blog posts (public/blog/presets/, made by scripts/make-blog-covers.mjs).
// Students choose one of these; admins can also upload a photo (blog/covers/…jpg).
export const PRESET_COVERS = [
  { id: 'school', en: 'School', bn: 'বিদ্যালয়' },
  { id: 'science', en: 'Science', bn: 'বিজ্ঞান' },
  { id: 'sports', en: 'Sports', bn: 'খেলাধুলা' },
  { id: 'arts', en: 'Arts & music', bn: 'শিল্প ও সংগীত' },
  { id: 'books', en: 'Books & writing', bn: 'বই ও লেখা' },
  { id: 'nature', en: 'Nature', bn: 'প্রকৃতি' },
  { id: 'celebration', en: 'Celebration', bn: 'উৎসব' },
  { id: 'ideas', en: 'Ideas', bn: 'ভাবনা' },
].map((c) => ({ ...c, path: `blog/presets/${c.id}.svg` }))

export const isPresetCover = (path) => PRESET_COVERS.some((c) => c.path === path)
