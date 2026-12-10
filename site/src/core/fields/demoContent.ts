import type { CheckboxField } from 'payload'

/**
 * Marks records seeded only to demo the staging site. Everything ticked here is
 * deleted before launch (PROJECT_PLAN.md, launch phase).
 */
export const demoContent: CheckboxField = {
  name: 'demoContent',
  type: 'checkbox',
  admin: {
    description: 'Seeded to demo the staging site. Delete before launch.',
    position: 'sidebar',
  },
  defaultValue: false,
  index: true,
  label: 'Demo content',
}
