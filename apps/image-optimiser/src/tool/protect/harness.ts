// DEV ONLY: mounts the Protect and clean harness (protect-harness.html). Refuses to run in a
// production build, and nothing else imports it, so no build contains it.
import { mount } from 'svelte';
import Harness from './Harness.svelte';

if (!import.meta.env.DEV) throw new Error('The Protect and clean harness is for the dev server only.');

mount(Harness, { target: document.getElementById('app')! });
