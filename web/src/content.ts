// Everything on the page that isn't a project. Projects live in the API's database.
export const person = {
  name: 'Charandeep K',
  email: 'charandeepk123@gmail.com',
  linkedin: 'https://www.linkedin.com/in/charandeep-k',
  /** Your GitHub profile link. The button stays hidden while this is empty. */
  github: 'https://github.com/charandeepk',
};

export const layers = [
  { name: 'Interface', tools: 'React, Angular, TypeScript, JavaScript, HTML, CSS' },
  { name: 'Services', tools: 'ASP.NET Core, C#, REST APIs, Java' },
  { name: 'Data', tools: 'SQL Server, PostgreSQL, MySQL, Contentful' },
  { name: 'Delivery', tools: 'Azure, Docker, GitHub Actions' },
];

export const kaplan = [
  { title: 'Features and fixes', text: 'New features, enhancements, bug fixes and hot fixes, planned in two-week sprints.' },
  { title: 'React apps in Contentful', text: 'Custom React apps built in Contentful, the headless CMS, with REST APIs that bring its content to the websites.' },
  { title: 'Azure delivery', text: 'Deploying and running the applications on Microsoft Azure across several environments.' },
  { title: 'Working with people', text: 'Day-to-day work with developers, QA engineers, marketing teams and business stakeholders.' },
];

/** Charandeep's own features on a live Kaplan page. The catalog is entirely their work. For the chatbot, they built and integrated the frontend, not the AI behind it. */
export const ownWork = {
  url: 'https://go.kaplan.com/eab/partnerships/jmhuber',
  features: [
    { name: 'AI chatbot', text: 'I built the chat interface and integrated it into Kaplan’s education benefits page, where employees of a partner company find out about online programs.', result: '' },
    { name: 'Digital catalog', text: 'I built the catalog on the same page from start to finish.', result: 'It brought in more leads and raised conversion rates.' },
  ],
};

/** Websites the Kaplan team manages. The page says this is shared work, so keep that wording if you edit it. */
export const websites = [
  { school: 'Purdue Global', links: [
    ['Main website', 'https://www.purdueglobal.edu/'],
    ['Online degrees', 'https://onlinedegrees.purdue.edu/purdue-global/'],
    ['Program information', 'https://apply.purdueglobal.edu/programs'],
    ['Nextlink', 'https://go.purdueglobal.edu/osp/nextlink/'],
  ] },
  { school: 'Wake Forest University', links: [
    ['School of Business', 'https://business.wfu.edu/'],
    ['School of Professional Studies', 'https://sps.wfu.edu/'],
  ] },
  { school: 'UMass Global', links: [['Main website', 'https://www.umassglobal.edu/']] },
  { school: 'Lynn University', links: [['Online degrees', 'https://online.lynn.edu/']] },
  { school: 'Creighton University', links: [['Degrees and programs', 'https://www.creighton.edu/academics/degrees-programs']] },
];

export const history = [
  { when: 'Sep 2025 – now', what: 'Software Engineer 1', where: 'Kaplan' },
  { when: 'Feb – May 2025', what: 'Data Science Intern', where: 'Prinston Smart Technologies' },
  { when: '2025', what: 'B.Tech, Computer Science and Engineering', where: 'New Horizon College of Engineering, GPA 8.91' },
];
