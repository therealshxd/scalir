<script lang="ts" module>
  export type IconName = 'upload' | 'folder' | 'chevron' | 'out' | 'compare' | 'down' | 'plus' | 'image' | 'alert' | 'close' | 'handle' | 'heart' | 'sliders' | 'doc' | 'lock' | 'lock-open' | 'eye-off' | 'marker' | 'search' | 'file-text';
</script>

<script lang="ts">
  // One stroke icon set, drawn on a 24 grid at one weight. Always decorative: the control that
  // holds it carries the name.
  let { name, class: cls = '' }: { name: IconName; class?: string } = $props();
</script>

<svg class="sc-icon sc-icon--{name} {cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  {#if name === 'upload'}
    <path d="M12 15V4" /><path d="m7 9 5-5 5 5" /><path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
  {:else if name === 'folder'}
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  {:else if name === 'chevron'}
    <path d="m6 9 6 6 6-6" />
  {:else if name === 'out'}
    <path d="M14 4h6v6" /><path d="M10 14 20 4" /><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
  {:else if name === 'compare'}
    <rect x="3" y="4" width="18" height="16" rx="2" /><path d="M12 4v16" /><path d="m8 10-2 2 2 2" /><path d="m16 10 2 2-2 2" />
  {:else if name === 'down'}
    <path d="M12 4v11" /><path d="m7 10 5 5 5-5" /><path d="M5 20h14" />
  {:else if name === 'doc'}
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /><path d="M9 13h6" /><path d="M9 17h6" />
  {:else if name === 'lock'}
    <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
  {:else if name === 'lock-open'}
    <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 7.5-2" />
  {:else if name === 'eye-off'}
    <path d="M3 3l18 18" /><path d="M10.6 5.1A9.9 9.9 0 0 1 12 5c5 0 8.5 4.2 9.5 7a12 12 0 0 1-2.6 3.9" /><path d="M6.6 6.7A12 12 0 0 0 2.5 12c1 2.8 4.5 7 9.5 7a9.6 9.6 0 0 0 4.2-1" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  {:else if name === 'marker'}
    <path d="m14 4 6 6-9 9H5v-6z" /><path d="m12 6 6 6" /><path d="M5 21h14" />
  {:else if name === 'search'}
    <circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" />
  {:else if name === 'file-text'}
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /><path d="M9 13h6" /><path d="M9 17h4" /><path d="M9 9h2" />
  {:else if name === 'plus'}
    <path d="M12 5v14" /><path d="M5 12h14" />
  {:else if name === 'image'}
    <rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5L5 20" />
  {:else if name === 'close'}
    <path d="M6 6l12 12" /><path d="M18 6 6 18" />
  {:else if name === 'handle'}
    <path d="m9 8-4 4 4 4" /><path d="m15 8 4 4-4 4" />
  {:else if name === 'heart'}
    <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
  {:else if name === 'sliders'}
    <path d="M4 7h9" /><path d="M17 7h3" /><circle cx="15" cy="7" r="2" /><path d="M4 17h3" /><path d="M11 17h9" /><circle cx="9" cy="17" r="2" />
  {:else if name === 'alert'}
    <path d="M12 3 2 20h20z" /><path d="M12 10v4" /><path d="M12 17h.01" />
  {/if}
</svg>
