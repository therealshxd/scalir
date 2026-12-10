import { faqsCollection, faqTopicsCollection } from '@/core/faqs/collections'

/** The collections whose layouts have FAQ sections. */
export const faqPlaces: 'pages'[] = ['pages']

// FAQs and their topics are the core's (src/core/faqs). The topic dropdown offers "Homepage", any
// custom topic added with the dropdown's "Add new". They label which page a question is for.
export const FAQs = faqsCollection({
  placesIn: faqPlaces,
  topicDescription:
    'Which page it’s for: Homepage, or + for a custom topic. Helps find it when choosing questions.',
})

export const FAQTopics = faqTopicsCollection({
  description: 'The topics in the FAQ topic dropdown, in this order (drag to reorder).',
})
