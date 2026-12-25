import { loadAcademicCatalog } from './utils/academicCatalog';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from './App';
import { api } from './utils/api';
// Avatar API behavior is covered by the dedicated integration tests.
jest.mock('./hooks/useAvatar', () => () => ({ url: '', loading: false, busy: false, hasAvatar: false, error: '',
  refresh: jest.fn(), upload: jest.fn(), remove: jest.fn(), imageError: jest.fn() }));

// CRA's Jest resolver predates React Router's /dom package export.
// Use the same real routing components through its primary entry point.
jest.mock('react-router-dom', () => jest.requireActual('react-router'));
jest.mock('./utils/api', () => ({ api: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn() } }));
jest.mock('axios', () => ({ isAxiosError: (error) => Boolean(error.response) }));

// Catalog loading behavior has dedicated tests; route/profile tests use warm data.
beforeAll(async () => { await loadAcademicCatalog(); });

const user = { setupCompleted: true, setupSemester: '', fullname: 'Phat Chung', email: 'student@example.com', phone: '', school: '', major: '' };
beforeEach(() => {
  jest.clearAllMocks();
  api.get.mockReset();
  api.get.mockResolvedValue({ data: [] });
  localStorage.clear();
  window.history.replaceState({}, '', '/signin');
  window.matchMedia = jest.fn().mockImplementation((query) => ({
    matches: query === '(min-width:900px)', media: query, onchange: null,
    addListener: jest.fn(), removeListener: jest.fn(), addEventListener: jest.fn(), removeEventListener: jest.fn(), dispatchEvent: jest.fn(),
  }));
});

async function openHome(path = '/p_chung') {
  localStorage.setItem('token', 'session-token');
  window.history.replaceState({}, '', path);
  api.get.mockImplementation((url) => Promise.resolve({ data: url === '/api/v1/courses' ? [] : user }));
  render(<App />);
  return screen.findByRole('heading', { name: 'Welcome home, Phat.' });
}

test('introduces IQLocker at the public root and opens sign in', async () => {
  window.history.replaceState({}, '', '/');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Get organized for the semester.' })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: /Example IQLocker dashboard for Student/ })).toHaveAttribute('src', '/dashboard-showcase.jpg');
  expect(screen.getByRole('heading', { name: 'Organize your semester by course' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Keep your study tools in one place' })).toBeInTheDocument();
  const comparison = within(screen.getByRole('table', { name: 'How is IQLocker different?' }));
  expect(comparison.getAllByRole('columnheader').map(header => header.textContent)).toEqual([
    'IQLocker', 'Notion', 'NotebookLM', 'Quizlet', 'MyStudyLife', 'StudyFetch',
  ]);
  expect(comparison.getAllByRole('rowheader')).toHaveLength(9);
  const reminders = within(comparison.getByRole('row', { name: /Get reminders/ }));
  expect(reminders.getAllByRole('img', { name: 'Included' })).toHaveLength(3);
  expect(reminders.getAllByText('Unavailable')).toHaveLength(3);
  expect(comparison.getAllByText('Partial support')).toHaveLength(9);
  expect(comparison.getAllByText('Unknown')).toHaveLength(10);
  const tools = screen.getByRole('img', { name: /IQLocker study tools concept with Qubi/ });
  expect(tools).toHaveTextContent('School tools');
  expect(tools).not.toHaveTextContent('Calculator');
  expect(screen.getByRole('heading', { name: 'Product roadmap' })).toBeInTheDocument();
  const nav = screen.getByRole('navigation', { name: 'Site navigation' });
  for (const label of ['Platform', 'Compare', 'Pricing', 'About']) {
    expect(within(nav).getByRole('link', { name: label })).toHaveAttribute('href', '/#' + label.toLowerCase());
  }
  expect(screen.queryByRole('heading', { name: 'How it works' })).not.toBeInTheDocument();
  const pricing = within(nav).getByRole('link', { name: 'Pricing' });
  fireEvent.click(pricing);
  expect(pricing).toHaveAttribute('aria-current', 'location');
  expect(within(nav).getByRole('link', { name: 'Platform' })).not.toHaveAttribute('aria-current');
  expect(screen.getAllByRole('link', { name: 'Create an account' })[0]).toHaveAttribute('href', '/signup');
  const header = within(screen.getByRole('banner'));
  expect(header.getByRole('link', { name: 'Start free' })).toHaveAttribute('href', '/signup');
  fireEvent.click(header.getByRole('link', { name: 'Sign in' }));
  expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
});

test('both landing logos return to the top and clear the section hash', async () => {
  window.history.replaceState({}, '', '/#pricing');
  const scroll = jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
  try {
    render(<App />);
    const logos = await screen.findAllByRole('link', { name: 'IQLocker' });
    expect(logos).toHaveLength(2);
    for (const logo of logos) {
      scroll.mockClear();
      fireEvent.click(logo);
      expect(scroll).toHaveBeenCalledWith(0, 0);
      expect(window.location.hash).toBe('');
    }
  } finally {
    scroll.mockRestore();
  }
});

test('tracks section boundaries in both scroll directions without rewriting the URL', async () => {
  window.history.replaceState({}, '', '/');
  render(<App />);
  const nav = await screen.findByRole('navigation', { name: 'Site navigation' });
  const ids = ['platform', 'compare', 'pricing', 'about'];
  let offset = 0;
  ['Platform', 'How is IQLocker different?', 'Pricing', 'About IQLocker'].forEach((name, index) => {
    const section = screen.getByRole('region', { name });
    section.style.scrollMarginTop = '76px';
    section.getBoundingClientRect = () => ({ top: 300 * (index + 1) - offset });
  });
  for (const index of [0, 1, 2, 3, 4, 3, 2, 1, 0]) {
    offset = 300 * index - 76;
    fireEvent.scroll(window);
    const selected = within(nav).queryByRole('link', { current: 'location' });
    expect(selected?.getAttribute('href')).toBe(index ? '/#' + ids[index - 1] : undefined);
  }
  expect(window.location.hash).toBe('');
});

test('opens the small-screen landing links in a dismissible menu', async () => {
  window.history.replaceState({}, '', '/');
  window.matchMedia.mockImplementation(query => ({
    matches: ['(max-width:900px)', '(max-width:760px)'].includes(query), media: query,
    addListener: jest.fn(), removeListener: jest.fn(), addEventListener: jest.fn(), removeEventListener: jest.fn(),
  }));
  render(<App />);
  const trigger = await screen.findByRole('button', { name: 'Open navigation menu' });
  const comparison = within(screen.getByRole('table', { name: 'How is IQLocker different?' }));
  expect(comparison.getAllByRole('columnheader')).toHaveLength(2);
  expect(comparison.getByRole('columnheader', { name: 'Notion' })).toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox', { name: 'Compare IQLocker with' }), { target: { value: 'StudyFetch' } });
  expect(comparison.getByRole('columnheader', { name: 'StudyFetch' })).toBeInTheDocument();
  expect(comparison.queryByRole('columnheader', { name: 'Notion' })).toBeNull();
  expect(screen.queryByRole('navigation', { name: 'Site navigation' })).toBeNull();
  fireEvent.click(trigger);
  const menu = await screen.findByRole('navigation', { name: 'Site navigation' });
  expect(within(menu).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/signin');
  expect(within(menu).getByRole('link', { name: 'Start free' })).toHaveAttribute('href', '/signup');
  for (const name of ['Platform', 'Compare', 'Pricing', 'About']) {
    expect(within(menu).getByRole('link', { name })).toBeInTheDocument();
  }
  fireEvent.click(within(menu).getByRole('link', { name: 'Pricing' }));
  expect(window.location.hash).toBe('#pricing');
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
});

test('shows workspace suggestions in the header and collapses when focus leaves', async () => {
  await openHome();
  fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Open search' }));
  const input = screen.getByRole('textbox', { name: 'Search workspace' });
  expect(input).toHaveFocus();
  fireEvent.blur(input, { relatedTarget: screen.getByRole('heading', { name: 'Welcome home, Phat.' }) });
  expect(screen.queryByRole('textbox', { name: 'Search workspace' })).toBeNull();

  api.get.mockImplementation((url) => Promise.resolve({
    data: url.endsWith('/study/search') ? {
      courses: [], documents: [], folders: [], work: [{ title: 'Graph assignment' }], passages: [],
    } : user,
  }));
  fireEvent.click(screen.getByRole('button', { name: 'Open search' }));
  const reopened = screen.getByRole('textbox', { name: 'Search workspace' });
  expect(reopened).toHaveValue('');
  fireEvent.change(reopened, { target: { value: ' graph & trees ' } });
  const suggestions = await screen.findByRole('region', { name: 'Search suggestions' });
  const result = await within(suggestions).findByRole('link', { name: /Graph assignment/ });
  expect(api.get).toHaveBeenCalledWith('/api/v1/study/search', expect.objectContaining({
    params: { q: 'graph & trees' },
  }));
  fireEvent.submit(screen.getByRole('search'));
  expect(window.location.pathname).toBe('/p_chung');
  fireEvent.blur(reopened, { relatedTarget: result });
  fireEvent.click(result);
  expect(await screen.findByRole('heading', { name: 'Upcoming deadlines', level: 1 })).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Search suggestions' })).toBeNull();
});

test('redirects an unauthenticated homepage visit to sign in', async () => {
  window.history.replaceState({}, '', '/p_chung');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/signin');
});

test('signs in and opens the name-based homepage with the returned token', async () => {
  api.post.mockResolvedValue({ data: { token: 'new-token', user } });
  render(<App />);
  await screen.findByLabelText(/Email address/);
  fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: user.email } });
  fireEvent.change(screen.getByLabelText('Password', { exact: false, selector: 'input' }), { target: { value: 'test-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('heading', { name: 'Welcome home, Phat.' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Small calendar' })).toBeInTheDocument();
  expect(localStorage.getItem('token')).toBe('new-token');
  expect(window.location.pathname).toBe('/p_chung');
});

test('restores the authenticated profile and canonicalizes a different URL handle', async () => {
  await openHome('/a_someone');
  expect(api.get).toHaveBeenCalledWith('/api/v1/user/me', expect.objectContaining({ headers: { Authorization: 'Bearer session-token' } }));
  expect(window.location.pathname).toBe('/p_chung');
});

test('expands navigation, switches features, and logs out through the pinned account menu', async () => {
  await openHome();
  fireEvent.click(screen.getByRole('button', { name: 'Expand navigation' }));
  expect(screen.getByRole('button', { name: 'Collapse navigation' })).toHaveAttribute('aria-expanded', 'true');
  fireEvent.click(screen.getByRole('link', { name: 'Courses', exact: true }));
  expect(await screen.findByRole('heading', { name: 'Courses', exact: true })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/p_chung/courses');
  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Log out' }));
  expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
  expect(localStorage.getItem('token')).toBeNull();
  expect(window.location.pathname).toBe('/signin');
});

test('clears an expired session', async () => {
  localStorage.setItem('token', 'expired');
  api.get.mockRejectedValue({ response: { status: 401 } });
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
  expect(localStorage.getItem('token')).toBeNull();
});

test('keeps the session on a connection failure and supports retry', async () => {
  localStorage.setItem('token', 'session-token');
  api.get.mockRejectedValueOnce(new Error('Network unavailable')).mockResolvedValueOnce({ data: user });
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('check your connection');
  expect(localStorage.getItem('token')).toBe('session-token');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByRole('heading', { name: 'Welcome home, Phat.' });
});

async function openProfile() {
  await openHome();
  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
  fireEvent.click(await screen.findByRole('menuitem', { name: 'My profile' }));
  await screen.findByRole('heading', { name: 'My profile', exact: true });
}

test('opens the profile route and cancels unsaved changes', async () => {
  await openProfile();
  expect(window.location.pathname).toBe('/p_chung/profile');
  expect(screen.getByLabelText('Email address')).toHaveAttribute('readonly');
  fireEvent.change(screen.getByLabelText(/First name/), { target: { value: 'Unsaved Name' } });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByLabelText(/First name/)).toHaveValue('Phat');
  expect(screen.getByLabelText(/Last name/)).toHaveValue('Chung');
  expect(api.patch).not.toHaveBeenCalled();
});

test('saves the name and updates the canonical profile URL', async () => {
  api.patch.mockResolvedValue({ data: { ...user, fullname: 'Phat Nguyen' } });
  await openProfile();
  fireEvent.change(screen.getByLabelText(/Last name/), { target: { value: 'Nguyen' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByText('Your profile has been saved.')).toHaveTextContent('Your profile has been saved.');
  expect(window.location.pathname).toBe('/p_nguyen/profile');
  expect(api.patch).toHaveBeenCalledWith('/api/v1/user/me', { fullname: 'Phat Nguyen', phone: '', school: '', major: '' }, expect.objectContaining({ headers: { Authorization: 'Bearer session-token' } }));
  expect(screen.getByLabelText(/Last name/)).toHaveValue('Nguyen');
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  fireEvent.click(screen.getByRole('link', { name: 'Home', exact: true }));
  expect(await screen.findByRole('heading', { name: 'Welcome home, Phat.' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/p_nguyen');
});

test('keeps unsaved input and the current route when saving fails', async () => {
  api.patch.mockRejectedValue({ response: { status: 500, data: { message: 'Unable to save right now' } } });
  await openProfile();
  fireEvent.change(screen.getByLabelText(/Last name/), { target: { value: 'Nguyen' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to save right now');
  expect(window.location.pathname).toBe('/p_chung/profile');
  expect(screen.getByLabelText(/Last name/)).toHaveValue('Nguyen');
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
});

test('requires signing in again when a profile save returns unauthorized', async () => {
  api.patch.mockRejectedValue({ response: { status: 401 } });
  await openProfile();
  fireEvent.change(screen.getByLabelText(/Last name/), { target: { value: 'Nguyen' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
  expect(localStorage.getItem('token')).toBeNull();
});


test('resets unsaved phone, school and major edits on Cancel', async () => {
  await openProfile();
  fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+1 555 010 1234' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'School name' }), { target: { value: 'Example University' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Major or field of study' }), { target: { value: 'Computer Science' } });
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByLabelText('Phone number')).toHaveValue('');
  expect(screen.getByRole('combobox', { name: 'School name' })).toHaveValue('');
  expect(screen.getByRole('combobox', { name: 'Major or field of study' })).toHaveValue('');
  expect(api.patch).not.toHaveBeenCalled();
});

test('previews an avatar locally and releases it when cancelled', async () => {
  URL.createObjectURL = jest.fn().mockReturnValue('blob:avatar-preview');
  URL.revokeObjectURL = jest.fn();
  await openProfile();
  const image = new File(['example-image'], 'avatar.png', { type: 'image/png' });
  fireEvent.change(screen.getByLabelText('Avatar image'), { target: { files: [image] } });
  expect(screen.getByRole('img', { name: user.fullname })).toHaveAttribute('src', 'blob:avatar-preview');
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:avatar-preview');
  expect(api.patch).not.toHaveBeenCalled();
});

test('rejects unsupported avatar files', async () => {
  await openProfile();
  fireEvent.change(screen.getByLabelText('Avatar image'), { target: { files: [new File(['document'], 'notes.pdf', { type: 'application/pdf' })] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('Choose a JPG, PNG, or WebP image');
  expect(api.patch).not.toHaveBeenCalled();
});


test('opens and closes the avatar picker from its camera control', async () => {
  await openProfile();
  fireEvent.click(screen.getByRole('button', { name: 'Change avatar' }));
  expect(await screen.findByRole('dialog', { name: 'Change avatar' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'or browse files' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Close avatar picker' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Change avatar' })).not.toBeInTheDocument());
});

test('accepts a dropped photo as a local preview and closes the picker', async () => {
  URL.createObjectURL = jest.fn().mockReturnValue('blob:dropped-avatar');
  URL.revokeObjectURL = jest.fn();
  await openProfile();
  fireEvent.click(screen.getByRole('button', { name: 'Change avatar' }));
  await screen.findByRole('dialog', { name: 'Change avatar' });
  const photo = new File(['photo'], 'avatar.png', { type: 'image/png' });
  fireEvent.drop(screen.getByLabelText('Photo drop area'), { dataTransfer: { files: [photo] } });
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Change avatar' })).not.toBeInTheDocument());
  expect(screen.getByRole('img', { name: user.fullname })).toHaveAttribute('src', 'blob:dropped-avatar');
  expect(api.patch).not.toHaveBeenCalled();
});

test('keeps the avatar picker open when multiple photos are dropped', async () => {
  await openProfile();
  fireEvent.click(screen.getByRole('button', { name: 'Change avatar' }));
  await screen.findByRole('dialog', { name: 'Change avatar' });
  const photo = new File(['photo'], 'avatar.png', { type: 'image/png' });
  fireEvent.drop(screen.getByLabelText('Photo drop area'), { dataTransfer: { files: [photo, photo] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('Please choose one photo at a time.');
  expect(screen.getByRole('dialog', { name: 'Change avatar' })).toBeInTheDocument();
});


test('saves phone, school and major without changing the name or route', async () => {
  const updated = { ...user, phone: '+1 555 010 1234', school: 'Example University', major: 'Computer Science' };
  api.patch.mockResolvedValue({ data: updated });
  await openProfile();
  fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: updated.phone } });
  fireEvent.change(screen.getByRole('combobox', { name: 'School name' }), { target: { value: updated.school } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Major or field of study' }), { target: { value: updated.major } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByText('Your profile has been saved.')).toHaveTextContent('Your profile has been saved.');
  expect(api.patch).toHaveBeenCalledWith('/api/v1/user/me', { fullname: user.fullname, phone: updated.phone, school: updated.school, major: updated.major }, expect.any(Object));
  expect(window.location.pathname).toBe('/p_chung/profile');
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
});

test('restores saved optional details on refresh and can clear a saved field', async () => {
  const saved = { ...user, phone: '+1 555 010 1234', school: 'Example University', major: 'Computer Science' };
  localStorage.setItem('token', 'session-token');
  window.history.replaceState({}, '', '/p_chung/profile');
  api.get.mockResolvedValue({ data: saved });
  api.patch.mockResolvedValue({ data: { ...saved, school: '' } });
  render(<App />);
  expect(await screen.findByRole('combobox', { name: 'School name' })).toHaveValue(saved.school);
  expect(screen.getByLabelText('Phone number')).toHaveValue(saved.phone);
  expect(screen.getByRole('combobox', { name: 'Major or field of study' })).toHaveValue(saved.major);
  fireEvent.change(screen.getByRole('combobox', { name: 'School name' }), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await screen.findByText('Your profile has been saved.');
  expect(screen.getByRole('combobox', { name: 'School name' })).toHaveValue('');
  expect(screen.getByRole('combobox', { name: 'Major or field of study' })).toHaveValue(saved.major);
});


test('opens and closes the notification panel from the top bar', async () => {
  await openHome();
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  expect(await screen.findByRole('dialog', { name: 'Notifications' })).toHaveTextContent('No notifications yet');
  fireEvent.click(screen.getByRole('button', { name: 'Close notifications' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Notifications' })).not.toBeInTheDocument());
});

test('requires a last name before an existing single-name account can save', async () => {
  const singleName = { ...user, fullname: 'Prince' };
  localStorage.setItem('token', 'session-token');
  window.history.replaceState({}, '', '/p_prince/profile');
  api.get.mockResolvedValue({ data: singleName });
  api.patch.mockResolvedValue({ data: { ...singleName, fullname: 'Prince Nelson', phone: '+1 555 010 1234' } });
  render(<App />);
  expect(await screen.findByLabelText(/First name/)).toHaveValue('Prince');
  expect(screen.getByLabelText(/Last name/)).toHaveValue('');
  expect(screen.getByLabelText(/Last name/)).toBeRequired();
  fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+1 555 010 1234' } });
  fireEvent.submit(screen.getByRole('form', { name: 'Edit profile' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('First name and last name are required.');
  expect(api.patch).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/Last name/), { target: { value: 'Nelson' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await screen.findByText('Your profile has been saved.');
  expect(api.patch).toHaveBeenCalledWith('/api/v1/user/me', { fullname: 'Prince Nelson', phone: '+1 555 010 1234', school: '', major: '' }, expect.any(Object));
});


test.each([/First name/, /Last name/])('rejects whitespace-only profile name input %s', async (label) => {
  await openProfile();
  fireEvent.change(screen.getByLabelText(label), { target: { value: '   ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('First name and last name are required.');
  expect(api.patch).not.toHaveBeenCalled();
});


test('shows missing profile details and links to completion without blocking Home', async () => {
  await openHome();
  expect(screen.getByRole('region', { name: 'Finish setting up your account' })).toHaveTextContent('Still needed: School, Major.');
  expect(screen.getByRole('heading', { name: 'Your courses' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Complete profile' }));
  expect(await screen.findByRole('heading', { name: 'My profile', exact: true })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/p_chung/profile');
});

test('lists only missing details, treating whitespace as incomplete', async () => {
  localStorage.setItem('token', 'session-token');
  api.get.mockResolvedValue({ data: { ...user, school: 'Example University', major: '   ', phone: '+1 555 010 1234' } });
  render(<App />);
  const reminder = await screen.findByRole('region', { name: 'Finish setting up your account' });
  expect(reminder).toHaveTextContent('Still needed: Major.');
  expect(reminder).not.toHaveTextContent('Still needed: School');
});

test('hides the setup reminder after all details are saved', async () => {
  const completed = { ...user, phone: '+1 555 010 1234', school: 'Example University', major: 'Computer Science' };
  api.patch.mockResolvedValue({ data: completed });
  await openHome();
  fireEvent.click(screen.getByRole('link', { name: 'Complete profile' }));
  await screen.findByRole('heading', { name: 'My profile', exact: true });
  fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: completed.phone } });
  fireEvent.change(screen.getByRole('combobox', { name: 'School name' }), { target: { value: completed.school } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Major or field of study' }), { target: { value: completed.major } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await screen.findByText('Your profile has been saved.');
  fireEvent.click(screen.getByRole('link', { name: 'Home', exact: true }));
  await screen.findByRole('heading', { name: 'Welcome home, Phat.' });
  expect(screen.queryByRole('region', { name: 'Finish setting up your account' })).not.toBeInTheDocument();
});

test('hides the setup reminder for an already complete account on refresh', async () => {
  localStorage.setItem('token', 'session-token');
  api.get.mockResolvedValue({ data: { ...user, phone: '+1 555 010 1234', school: 'Example University', major: 'Computer Science' } });
  render(<App />);
  await screen.findByRole('heading', { name: 'Welcome home, Phat.' });
  expect(screen.queryByRole('region', { name: 'Finish setting up your account' })).not.toBeInTheDocument();
});


test('preserves a deep course link while canonicalizing the student handle', async () => {
  const id = '507f1f77bcf86cd799439011';
  localStorage.setItem('token', 'session-token');
  window.history.replaceState({}, '', `/wrong_handle/courses/${id}`);
  api.get.mockImplementation((url) => Promise.resolve({ data: url === '/api/v1/user/me' ? user : { id, name: 'Biology', code: 'BIO101', semester: 'Fall 2026' } }));
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Biology' })).toBeInTheDocument();
  expect(window.location.pathname).toBe(`/p_chung/courses/${id}`);
  expect(screen.getByRole('link', { name: 'Courses', exact: true, current: 'page' })).toHaveAttribute('aria-current', 'page');
});

test('preserves a direct nested-folder path when correcting the account handle', async () => {
  const courseId = '507f1f77bcf86cd799439011';
  const folderId = '507f1f77bcf86cd799439012';
  localStorage.setItem('token', 'session-token');
  window.history.replaceState({}, '', `/a_other/courses/${courseId}/folders/${folderId}`);
  api.get.mockImplementation((url) => Promise.resolve({ data: url === '/api/v1/user/me' ? user : url.endsWith('/folders') ? { folders: [], breadcrumbs: [{ id: folderId, name: 'Lectures', materialType: 'lecture' }] } : { id: courseId, name: 'Biology' } }));
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Lectures' })).toBeInTheDocument();
  expect(window.location.pathname).toBe(`/p_chung/courses/${courseId}/folders/${folderId}`);
  expect(screen.getByRole('link', { name: 'Courses', exact: true, current: 'page' })).toBeInTheDocument();
});

test('places notifications above account in the sidebar and removes requested slogans', async () => {
  await openHome();
  const bell = screen.getByRole('button', { name: 'Notifications', exact: true });
  const account = screen.getByRole('button', { name: 'Account menu' });
  const navigation = screen.getByRole('navigation', { name: 'Main navigation' });
  expect(navigation).toContainElement(bell);
  expect(navigation).toContainElement(account);
  expect(bell.compareDocumentPosition(account) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.queryByText('Store Smart. Analyze Smarter.')).not.toBeInTheDocument();
  expect(screen.queryByText('A clearer space for everything you’re learning.')).not.toBeInTheDocument();
  expect(screen.queryByText('IQLocker · A little organization. A lot of possibility.')).not.toBeInTheDocument();
});

test('keeps notifications above account in the mobile navigation drawer', async () => {
  window.matchMedia = jest.fn().mockImplementation(query => ({ matches: false, media: query,
    addListener: jest.fn(), removeListener: jest.fn(), addEventListener: jest.fn(), removeEventListener: jest.fn() }));
  await openHome();
  fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
  const bell = await screen.findByRole('button', { name: 'Notifications', exact: true });
  const account = screen.getByRole('button', { name: 'Account menu' });
  const navigation = screen.getByRole('navigation', { name: 'Main navigation' });
  expect(navigation).toContainElement(bell);
  expect(navigation).toContainElement(account);
  expect(bell.compareDocumentPosition(account) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test.each(['/p_chung', '/p_chung/profile', '/p_chung/courses'])('requires setup on direct workspace entry: %s', async path => {
  localStorage.setItem('token', 'session-token');
  window.history.replaceState({}, '', path);
  api.get.mockImplementation(url => Promise.resolve({ data: url === '/api/v1/user/me' ? { ...user, setupCompleted: false } : [] }));
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Welcome to IQLocker' })).toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Main navigation' })).not.toBeInTheDocument();
  expect(api.get.mock.calls.some(([url]) => url === '/api/v1/courses')).toBe(false);
  expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument();
});

test('finishes setup and opens the workspace with the saved semester prefilled for new courses', async () => {
  localStorage.setItem('token', 'session-token');
  const saved = { ...user, graduationYear: 2028, setupCompleted: true, setupSemester: 'Fall 2026', school: 'Example University', major: 'Computer Science' };
  api.get.mockImplementation(url => Promise.resolve({ data: url === '/api/v1/user/me' ? { ...saved, setupCompleted: false } : url === '/api/v1/semesters' ? [{ name: 'Fall 2026', startDate: '2026-09-08' }] : [] }));
  api.put.mockResolvedValue({ data: saved });
  render(<App />);
  await screen.findByRole('heading', { name: 'Welcome to IQLocker' });
  const setup = within(screen.getByRole('main'));
  const start = setup.getByRole('button', { name: 'Get started' });
  await waitFor(() => expect(start).toBeEnabled());
  fireEvent.click(start);
  fireEvent.click(setup.getByRole('button', { name: 'Continue' }));
  fireEvent.click(setup.getByRole('button', { name: 'Enter my workspace' }));
  await screen.findByRole('heading', { name: 'Welcome home, Phat.' });
  expect(screen.queryByText('Welcome to IQLocker')).not.toBeInTheDocument();
  const navigation = within(screen.getByRole('navigation', { name: 'Main navigation' }));
  fireEvent.click(navigation.getByRole('link', { name: 'Courses', exact: true }));
  await screen.findByRole('heading', { name: 'No courses yet' });
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: /Create course/ }));
  expect(await screen.findByLabelText('Semester (optional)')).toHaveValue('Fall 2026');
});

test('edits and saves expected graduation year in the profile', async () => {
  const saved = { ...user, graduationYear: 2028, school: 'Example University', major: 'Computer Science' };
  localStorage.setItem('token', 'session-token');
  window.history.replaceState({}, '', '/p_chung/profile');
  api.get.mockImplementation(url => Promise.resolve({ data: url === '/api/v1/user/me' ? saved : [] }));
  api.patch.mockResolvedValue({ data: { ...saved, graduationYear: 2029 } });
  render(<App />);
  const input = await screen.findByLabelText('Expected graduation year');
  expect(input).toHaveValue(2028);
  fireEvent.change(input, { target: { value: '2030' } });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(input).toHaveValue(2028);
  fireEvent.change(input, { target: { value: '2029' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await screen.findByText('Your profile has been saved.');
  expect(api.patch).toHaveBeenCalledWith('/api/v1/user/me', expect.objectContaining({ graduationYear: 2029 }), expect.any(Object));
  expect(input).toHaveValue(2029);
});

test('shows user management in the admin profile menu and opens the management route', async () => {
  const admin = { ...user, role: 'admin' };
  localStorage.setItem('token', 'session-token');
  api.get.mockImplementation(url => Promise.resolve({ data: url === '/api/v1/user/me' ? admin : url === '/api/v1/admin/users' ? { users: [{ id: '000000000000000000000001', fullname: admin.fullname, email: admin.email, role: 'admin' }], total: 1, page: 1, limit: 20 } : [] }));
  render(<App />);
  await screen.findByRole('heading', { name: 'Welcome home, Phat.' });
  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
  const menu = within(await screen.findByRole('menu'));
  fireEvent.click(menu.getByRole('menuitem', { name: 'User management' }));
  const workspace = within(screen.getByRole('main'));
  await workspace.findByRole('heading', { name: 'User management' });
  expect(window.location.pathname).toBe('/p_chung/user-management');
  expect(await workspace.findByRole('table', { name: 'Users' })).toBeInTheDocument();
});
test('hides user management for normal accounts and rejects direct UI navigation', async () => {
  await openHome('/p_chung/user-management');
  expect(window.location.pathname).toBe('/p_chung');
  expect(api.get.mock.calls.some(([url]) => url === '/api/v1/admin/users')).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
  await screen.findByRole('menuitem', { name: 'My profile' });
  expect(screen.queryByRole('menuitem', { name: 'User management' })).not.toBeInTheDocument();
});
