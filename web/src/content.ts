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

/** Charandeep's own features live at Kaplan. The catalog is entirely their work. For the chatbot, they built and integrated the frontend, not the AI behind it. */
export const ownWork = {
  features: [
    { name: 'AI chatbot', text: 'I built the chat interface and integrated it into a live page where visitors find out about online programs.', result: '' },
    { name: 'Digital catalog', text: 'I built the catalog on the same page from start to finish.', result: 'It brought in more leads and raised conversion rates.' },
  ],
};

/** Shown under the Kaplan role, newest first. */
export const earlier = [
  {
    id: 'internship', when: 'Feb – May 2025', what: 'Data Science Intern', where: 'Prinston Smart Technologies',
    text: 'I developed and deployed machine learning models for early prediction of heart disease and diabetes, and built an interactive Streamlit app that explains each prediction. It runs in Docker.',
    link: { label: 'See the project', href: '#projects' },
  },
];

/** Two separate awards at Kaplan. The texts are summaries, not quotes. */
export const awards = [
  {
    when: 'July',
    reason: 'For commitment and ownership in updating the Program Finder across all marketing sites, from working with business stakeholders and giving demos to delivering it with good quality.',
    also: 'Also for quickly fixing many bugs in an internal Angular tool, and for several enhancements across the sites.',
  },
  { when: 'First month on the team', reason: 'For picking up the codebase quickly and delivering high-quality work.', also: '' },
];

export const education = [
  { what: 'B.Tech, Computer Science and Engineering', where: 'New Horizon College of Engineering', year: '2025', gpa: '8.91' },
  { what: 'HSC KSEEB, Physics, Chemistry and Mathematics', where: 'Narayana College', year: '2021', gpa: '9.13' },
  { what: 'SSC CBSE', where: 'Nandi International School', year: '2019', gpa: '8.30' },
];

/** To update the resume, replace both files in web/public/resume. The image is what visitors preview. */
export const resume = { pdf: 'resume/Charandeep-K-resume.pdf', image: 'resume/resume.webp' };
