const form = document.querySelector('#contact-form');
const status = document.querySelector('#contact-status');
const submit = form.querySelector('button[type="submit"]');

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled || !form.reportValidity()) return;
  const contact = form.elements.contact.value.trim();
  const message = form.elements.message.value.trim();
  if (!contact || !message) {
    status.textContent = '请填写联系方式和咨询内容。';
    status.dataset.state = 'error';
    (contact ? form.elements.message : form.elements.contact).focus();
    return;
  }
  submit.disabled = true;
  submit.textContent = '正在提交…';
  form.setAttribute('aria-busy', 'true');
  status.textContent = '';
  delete status.dataset.state;
  try {
    const response = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ contact, message, website: form.elements.website.value }),
      signal: AbortSignal.timeout(30000),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || data?.ok !== true) {
      throw new Error(data?.message || '暂时无法提交，请稍后重试，或直接发送邮件至 norio-office@foxmail.com。');
    }
    form.reset();
    status.dataset.state = 'success';
    status.textContent = '提交成功，感谢你的留言。我们会通过你留下的联系方式回复。';
  } catch (error) {
    status.dataset.state = 'error';
    status.textContent = error.name === 'TimeoutError'
      ? '暂未收到提交结果，请稍后重试，或直接通过邮箱联系我们。'
      : error instanceof TypeError ? '网络连接失败，请稍后重试，或直接通过邮箱联系我们。'
      : error.message || '暂时无法提交，请稍后重试。';
  } finally {
    submit.disabled = false;
    submit.textContent = '确定';
    form.removeAttribute('aria-busy');
    status.focus();
  }
});
