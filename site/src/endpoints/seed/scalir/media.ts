// Images the import uploads, from ./assets (web-sized copies of the old site's illustrations,
// until Plan 3 replaces them with screenshots). Alt text is the old site's, word for word.
export const MEDIA: Record<string, { file: string; alt: string }> = {
  logo: { file: 'scalir-logo.png', alt: 'Scalir' },
  'before-after': {
    file: 'bulk-image-compression-before-after.webp',
    alt: 'Before and after bulk image compression showing a smaller file size at the same quality',
  },
  private: {
    file: 'private-in-browser-image-optimiser.webp',
    alt: 'Images being optimised privately in a web browser with nothing uploaded to a server',
  },
  'web-workflow': {
    file: 'compress-images-for-web-workflow.webp',
    alt: 'Compressing images for a website to speed up page load',
  },
  resize: {
    file: 'resize-images-online-lanczos.webp',
    alt: 'Resizing images online to a smaller dimension while keeping quality',
  },
  heic: {
    file: 'convert-heic-to-jpg-iphone.webp',
    alt: 'Converting an iPhone HEIC photo to a web-ready JPG',
  },
  'self-hosted': {
    file: 'self-hosted-image-compressor-docker.webp',
    alt: 'Self-hosted image compressor running in Docker behind a firewall',
  },
  desktop: {
    file: 'desktop-image-compressor-windows-linux.webp',
    alt: 'Scalir desktop image compressor running offline on Windows and Linux',
  },
}
