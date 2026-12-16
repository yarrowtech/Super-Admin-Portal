// Restaurant POS Software - Cold Calling & Lead Qualification script.
// Used by the EFNBMMS product questionnaire in the Sales Query wizard.
// Answers are stored in SalesQuery.answers as { question, answer } pairs, so
// adding or reordering entries here needs no backend change.

export const RESTAURANT_TYPES = [
  'Restaurant', 'Cafe', 'QSR', 'Cloud Kitchen', 'Fine Dining', 'Bakery', 'Other',
];

// kind: 'radio' (single choice) | 'checkbox' (multi choice) | 'text' | 'textarea'
export const POS_SECTIONS = [
  {
    id: 'operations',
    label: 'Current Business Operations',
    description: 'How the outlet runs today. Ask each question and record the answer as given.',
    icon: 'point_of_sale',
    questions: [
      {
        id: 'q1',
        kind: 'radio',
        required: true,
        question: 'How do you currently manage your billing?',
        options: ['Manual billing', 'POS software', 'Excel / Google Sheets', 'Combination of methods', 'Other'],
      },
      {
        id: 'q2',
        kind: 'radio',
        required: true,
        question: 'How many restaurants or outlets do you operate?',
        options: ['1', '2–5', '6–10', '11–20', 'More than 20'],
      },
      {
        id: 'q3',
        kind: 'radio',
        question: 'How many staff members are involved in billing, kitchen and stock management?',
        options: ['1–5', '6–10', '11–20', '21–50', 'More than 50'],
      },
      {
        id: 'q4',
        kind: 'checkbox',
        question: 'How do customers currently place orders?',
        options: ['Waiter only', 'QR ordering only', 'Both waiter and QR ordering', 'Counter ordering', 'Online food delivery platforms', 'Other'],
      },
    ],
  },
  {
    id: 'painpoints',
    label: 'Business Pain Points',
    description: 'Surface the problems the prospect already feels. These answers drive the pitch.',
    icon: 'report_problem',
    questions: [
      {
        id: 'q5',
        kind: 'radio',
        question: 'Do you face mistakes in bills or GST calculations?',
        options: ['Frequently', 'Sometimes', 'Rarely', 'Never', 'Not sure'],
      },
      {
        id: 'q6',
        kind: 'radio',
        question: 'How do you currently track your inventory and stock?',
        options: ['Manually', 'Excel / Google Sheets', 'POS software', 'Dedicated inventory software', 'No proper tracking system'],
      },
      {
        id: 'q6a',
        kind: 'radio',
        followUp: true,
        question: 'Do you ever run out of stock unexpectedly?',
        options: ['Frequently', 'Sometimes', 'Rarely', 'Never'],
      },
      {
        id: 'q7',
        kind: 'radio',
        question: 'How do you order from vendors and track outstanding payments?',
        options: ['Phone calls / WhatsApp', 'Manual registers', 'Excel / Google Sheets', 'Software', 'Combination of methods'],
      },
      {
        id: 'q7a',
        kind: 'radio',
        followUp: true,
        question: 'Do you face difficulties tracking vendor payments?',
        options: ['Yes', 'No', 'Sometimes'],
      },
      {
        id: 'q8',
        kind: 'radio',
        question: 'Can you monitor daily sales and staff attendance without physically visiting the restaurant?',
        options: ['Yes, both', 'Daily sales only', 'Staff attendance only', 'No'],
      },
      {
        id: 'q9',
        kind: 'checkbox',
        question: 'Do you have a system to bring customers back?',
        options: ['Loyalty / Rewards programme', 'SMS / WhatsApp offers', 'Discount coupons', 'Customer database', 'No customer retention system', 'Other'],
      },
    ],
  },
  {
    id: 'budget',
    label: 'Purchase Decision & Budget',
    description: 'Qualify authority and spend before offering a demo.',
    icon: 'payments',
    questions: [
      {
        id: 'q10',
        kind: 'radio',
        required: true,
        question: 'Who makes the final decision regarding software purchases?',
        options: ['Owner', 'Business Partner', 'Restaurant Manager', 'Operations Head', 'IT Manager', 'Other'],
      },
      {
        id: 'q11',
        kind: 'radio',
        required: true,
        question: 'What is your approximate monthly budget for restaurant management software?',
        options: ['Below ₹500', '₹500–₹1,000', '₹1,000–₹2,500', '₹2,500–₹5,000', '₹5,000–₹10,000', 'Above ₹10,000', 'Not decided'],
      },
    ],
  },
];

// Internal-only fields. Never read these out to the restaurant owner.
export const POS_INTERNAL_FIELDS = [
  { id: 'leadInterest', label: 'Lead Interest', kind: 'radio', required: true, options: ['Hot', 'Warm', 'Cold'] },
  { id: 'demoInterest', label: 'Demo Interest', kind: 'radio', required: true, options: ['Yes', 'No', 'Maybe'] },
  { id: 'currentSoftware', label: 'Current Software Name', kind: 'text', placeholder: 'e.g. Petpooja, none' },
  { id: 'mainProblem', label: 'Main Problem Identified', kind: 'textarea', placeholder: 'The single biggest pain the prospect described' },
  { id: 'demoScheduled', label: 'Demo Scheduled', kind: 'radio', options: ['Yes', 'No'] },
  { id: 'followUpRequired', label: 'Follow-up Required', kind: 'radio', options: ['Yes', 'No'] },
  { id: 'nextFollowUpDate', label: 'Next Follow-up Date', kind: 'date' },
  { id: 'additionalRemarks', label: 'Additional Remarks', kind: 'textarea', placeholder: 'Anything else worth passing to the next caller' },
];

export const POS_ALL_QUESTIONS = POS_SECTIONS.flatMap((section) => section.questions);

export const posAnswerToString = (value) =>
  Array.isArray(value) ? value.filter(Boolean).join(', ') : String(value ?? '').trim();

export const posHasAnswer = (value) =>
  Array.isArray(value) ? value.length > 0 : Boolean(String(value ?? '').trim());
