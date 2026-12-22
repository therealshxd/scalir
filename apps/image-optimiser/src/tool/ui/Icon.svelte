<script lang="ts" module>
  export type IconName = 'upload' | 'folder' | 'chevron' | 'out' | 'compare' | 'down' | 'plus' | 'image' | 'alert' | 'close' | 'handle' | 'heart' | 'sliders' | 'doc' | 'lock'
    | 'rotate-left' | 'rotate-right' | 'trash' | 'undo' | 'redo' | 'scissors' | 'arrow-left' | 'arrow-right' | 'check';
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
  {:else if name === 'rotate-right'}
    <path d="M21 12a9 9 0 1 1-3-6.7" /><path d="M21 4v5h-5" />
  {:else if name === 'rotate-left'}
    <path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" />
  {:else if name === 'trash'}
    <path d="M4 7h16" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="m6 7 1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12" /><path d="M9 7V4h6v3" />
  {:else if name === 'undo'}
    <path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" />
  {:else if name === 'redo'}
    <path d="m15 14 5-5-5-5" /><path d="M20 9H10a6 6 0 0 0 0 12h3" />
  {:else if name === 'scissors'}
    <circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4 8.1 15.9" /><path d="M14.5 14.5 20 20" /><path d="M8.1 8.1 12 12" />
  {:else if name === 'arrow-left'}
    <path d="M19 12H5" /><path d="m11 6-6 6 6 6" />
  {:else if name === 'arrow-right'}
    <path d="M5 12h14" /><path d="m13 6 6 6-6 6" />
  {:else if name === 'check'}
    <path d="m5 12 5 5 9-10" />
  {:else if name === 'alert'}
    <path d="M12 3 2 20h20z" /><path d="M12 10v4" /><path d="M12 17h.01" />
  {/if}
</svg>
