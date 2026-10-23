/**
 * Public API of the `photos` feature (R4, ENG-458): code outside `features/photos/` imports
 * only from here. Add an export when another feature, a view or a layout needs it; never
 * re-export a file with import side effects, a heavy library or server-only code.
 */
export { default as PhotosPhotoGrid } from './components/photo-grid.vue';
export { useMyPhotos } from './composables/use-my-photos';
export { putWithProgress } from './put-with-progress';
