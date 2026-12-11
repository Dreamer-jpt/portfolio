(function () {
  const Store = window.PortfolioStore;
  const { escapeHtml, safeUrl } = Store;

  const NAV_ITEMS = [
    { id: 'overview', label: 'Dashboard Overview', icon: 'bi-speedometer2' },
    { id: 'profile', label: 'Profile & Photo', icon: 'bi-person-circle' },
    { id: 'about', label: 'About Me', icon: 'bi-person-lines-fill' },
    { id: 'education', label: 'Education', icon: 'bi-mortarboard' },
    { id: 'skills', label: 'Technical Skills', icon: 'bi-terminal' },
    { id: 'projects', label: 'Projects', icon: 'bi-rocket-takeoff' },
    { id: 'internships', label: 'Internships', icon: 'bi-briefcase' },
    { id: 'certifications', label: 'Certifications', icon: 'bi-patch-check' },
    { id: 'resume', label: 'Resume PDF', icon: 'bi-file-earmark-pdf' },
    { id: 'messages', label: 'Contact Messages', icon: 'bi-envelope' },
    { id: 'settings', label: 'Website Settings', icon: 'bi-sliders' },
  ];

  let baseData = null;
  let undoManager = null;
  let activeTab = 'overview';
  let searchTerm = '';
  let filterValue = 'ALL';

  let crudModalInst = null;
  let confirmModalInst = null;
  let historyModalInst = null;
  let githubModalInst = null;
  let confirmCallback = null;

  const showToast = (message, type = 'success') => {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const isError = type === 'error';
    const isInfo = type === 'info';
    const icon = isError
      ? 'bi-exclamation-triangle-fill text-danger'
      : isInfo
        ? 'bi-info-circle-fill text-info'
        : 'bi-check-circle-fill text-success';

    const el = document.createElement('div');
    el.className = 'toast show align-items-center border-0 mb-2';
    el.style.cssText = `background: rgba(15, 23, 42, 0.96); backdrop-filter: blur(14px); border: 1px solid ${
      isError ? 'rgba(239,68,68,0.4)' : isInfo ? 'rgba(59,130,246,0.4)' : 'rgba(34,197,94,0.4)'
    }; border-radius: 12px; color: #f8fafc; box-shadow: 0 12px 30px rgba(0,0,0,0.45);`;
    el.innerHTML = `
      <div class="d-flex align-items-center px-3 py-2">
        <i class="bi ${icon} me-2 fs-5"></i>
        <div class="toast-body p-1 flex-grow-1 small">${escapeHtml(message)}</div>
        <button type="button" class="btn-close btn-close-white ms-2" aria-label="Close"></button>
      </div>
    `;
    el.querySelector('.btn-close').addEventListener('click', () => el.remove());
    container.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  };

  const askConfirm = ({ title, message, confirmLabel = 'Confirm', btnClass = 'btn-danger', onConfirm }) => {
    document.getElementById('confirm-modal-title').innerHTML = `<i class="bi bi-exclamation-triangle-fill text-warning"></i> ${escapeHtml(
      title
    )}`;
    document.getElementById('confirm-modal-message').textContent = message;
    const okBtn = document.getElementById('confirm-modal-ok');
    okBtn.className = `btn ${btnClass} btn-sm px-3`;
    okBtn.textContent = confirmLabel;
    confirmCallback = onConfirm;
    confirmModalInst.show();
  };

  const getDraft = () => undoManager.getState();

  const applyDraftMutation = (mutatorFn, label = 'Updated draft', { recordHistory = false } = {}) => {
    const current = undoManager.getState();
    const next = mutatorFn(Store.deepClone(current));
    undoManager.commit(next, label);
    Store.saveDraft(next, label, { recordHistory });
    updateTopbarState();
    renderActivePanel();
  };

  const updateTopbarState = () => {
    if (!undoManager || !baseData) return;
    const undoBtn = document.getElementById('undo-btn');
    const redoBtn = document.getElementById('redo-btn');
    undoBtn.disabled = !undoManager.canUndo();
    redoBtn.disabled = !undoManager.canRedo();
    undoBtn.title = undoManager.canUndo() ? `Undo (${undoManager.undoCount()})` : 'Nothing to Undo';
    redoBtn.title = undoManager.canRedo() ? `Redo (${undoManager.redoCount()})` : 'Nothing to Redo';

    const hasDraft = Store.hasUnsavedDraft(baseData);
    const pill = document.getElementById('draft-status-pill');
    if (hasDraft) {
      pill.className = 'badge rounded-pill bg-warning bg-opacity-25 text-warning border border-warning border-opacity-25 ms-2';
      pill.textContent = 'Unpublished Draft';
    } else {
      pill.className = 'badge rounded-pill bg-success bg-opacity-25 text-success border border-success border-opacity-25 ms-2';
      pill.textContent = 'Synced & Published';
    }

    const titleObj = NAV_ITEMS.find((n) => n.id === activeTab);
    document.getElementById('admin-panel-title').textContent = titleObj ? titleObj.label : 'Admin';
  };

  const renderSidebar = () => {
    const unread = Store.getMessages().filter((m) => !m.isRead).length;
    document.getElementById('admin-sidebar-nav').innerHTML = NAV_ITEMS.map(
      (item) => `
      <button type="button" data-tab="${item.id}" class="admin-nav-item ${activeTab === item.id ? 'active' : ''}">
        <i class="bi ${item.icon}"></i>
        <span class="flex-grow-1">${escapeHtml(item.label)}</span>
        ${item.id === 'messages' && unread > 0 ? `<span class="badge rounded-pill bg-primary">${unread}</span>` : ''}
      </button>
    `
    ).join('');

    document.querySelectorAll('#admin-sidebar-nav [data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-tab');
        searchTerm = '';
        filterValue = 'ALL';
        closeMobileSidebar();
        renderSidebar();
        updateTopbarState();
        renderActivePanel();
      });
    });

    const session = Store.getAdminSession();
    document.getElementById('admin-user-label').innerHTML = `<i class="bi bi-person-check me-2 text-success"></i>${escapeHtml(
      session?.username || 'Admin'
    )}`;
  };

  const openMobileSidebar = () => {
    document.getElementById('admin-sidebar').classList.add('open');
    document.getElementById('sidebar-backdrop').classList.remove('d-none');
  };

  const closeMobileSidebar = () => {
    document.getElementById('admin-sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.add('d-none');
  };

  // ==================== PANELS ====================

  const renderOverviewPanel = (draft) => {
    const unread = Store.getMessages().filter((m) => !m.isRead).length;
    const lastUpdated = draft.settings?.lastUpdated
      ? new Date(draft.settings.lastUpdated).toLocaleString()
      : 'Not yet recorded';

    const stats = [
      { label: 'Total Projects', value: (draft.projects || []).length, icon: 'bi-rocket-takeoff', color: '#3b82f6', tab: 'projects' },
      { label: 'Total Skills', value: (draft.skills || []).length, icon: 'bi-terminal', color: '#8b5cf6', tab: 'skills' },
      { label: 'Certifications', value: (draft.certifications || []).length, icon: 'bi-patch-check', color: '#10b981', tab: 'certifications' },
      { label: 'Internships', value: (draft.internships || []).length, icon: 'bi-briefcase', color: '#f59e0b', tab: 'internships' },
    ];

    return `
      <div class="d-grid gap-4">
        <div class="row g-3">
          ${stats
            .map(
              (c) => `
              <div class="col-sm-6 col-xl-3">
                <div class="glass-card glass-card-hover p-4 h-100 overview-card" data-go-tab="${c.tab}" style="cursor: pointer;">
                  <div class="d-flex justify-content-between align-items-start">
                    <div>
                      <div class="small text-secondary mb-1">${escapeHtml(c.label)}</div>
                      <div class="display-6 fw-bold text-white">${c.value}</div>
                    </div>
                    <div class="rounded-3 d-flex align-items-center justify-content-center" style="width: 44px; height: 44px; background: ${c.color}22; color: ${c.color};">
                      <i class="bi ${c.icon} fs-5"></i>
                    </div>
                  </div>
                  <div class="small text-primary mt-3">Manage <i class="bi bi-arrow-right ms-1"></i></div>
                </div>
              </div>`
            )
            .join('')}
        </div>

        <div class="row g-3">
          <div class="col-lg-7">
            <div class="glass-card p-4 h-100">
              <h5 class="fw-bold text-white mb-3">GitHub Pages Publishing Workflow</h5>
              <p class="text-secondary small">
                Edits are saved automatically to your browser <strong>LocalStorage</strong> draft. Preview your draft, publish locally, then export <code>portfolio-data.json</code> to push changes to GitHub.
              </p>
              <div class="d-flex flex-wrap gap-2 mb-3">
                <button type="button" class="btn btn-accent btn-sm" id="ov-export-btn">
                  <i class="bi bi-download me-1"></i> Export Website Data (portfolio-data.json)
                </button>
                <button type="button" class="btn btn-glass btn-sm" id="ov-import-btn">
                  <i class="bi bi-upload me-1"></i> Import Website Data
                </button>
                <button type="button" class="btn btn-glass btn-sm" id="ov-github-guide-btn">
                  <i class="bi bi-github me-1"></i> GitHub Push Guide
                </button>
              </div>
              <div class="d-grid gap-2">
                <div class="d-flex justify-content-between p-3 rounded-3 bg-white bg-opacity-5 small">
                  <span class="text-secondary"><i class="bi bi-clock-history me-2 text-primary"></i>Last Published</span>
                  <span class="font-mono-code text-white">${escapeHtml(lastUpdated)}</span>
                </div>
                <div class="d-flex justify-content-between p-3 rounded-3 bg-white bg-opacity-5 small">
                  <span class="text-secondary"><i class="bi bi-file-earmark-pdf me-2 text-primary"></i>Active Resume</span>
                  <span class="text-white">${escapeHtml(draft.resume?.fileName || 'None')}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="col-lg-5">
            <div class="glass-card p-4 h-100">
              <h5 class="fw-bold text-white mb-3">Quick Actions</h5>
              <div class="d-grid gap-2">
                <button type="button" class="btn btn-glass text-start d-flex justify-content-between align-items-center overview-card" data-go-tab="messages">
                  <span><i class="bi bi-envelope-open me-2 text-primary"></i>Contact Inbox</span>
                  <span class="badge rounded-pill bg-primary">${unread} unread</span>
                </button>
                <button type="button" class="btn btn-glass text-start overview-card" data-go-tab="profile">
                  <i class="bi bi-person-circle me-2 text-primary"></i>Edit Profile &amp; Photo
                </button>
                <button type="button" class="btn btn-glass text-start overview-card" data-go-tab="resume">
                  <i class="bi bi-file-earmark-arrow-up me-2 text-primary"></i>Replace Resume PDF
                </button>
                <button type="button" class="btn btn-glass text-start overview-card" data-go-tab="settings">
                  <i class="bi bi-sliders me-2 text-primary"></i>Theme, Social Links &amp; Sections
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  };

  const renderProfilePanel = (draft) => {
    const p = draft.profile || {};
    const photoUrl = safeUrl(p.photoUrl);
    return `
      <div class="glass-card p-4">
        <div class="d-flex justify-content-between align-items-center mb-4">
          <div>
            <h4 class="fw-bold text-white mb-1">Profile &amp; Photo</h4>
            <p class="text-secondary small mb-0">Update hero details, profile photo, and contact links.</p>
          </div>
          <div class="form-check form-switch">
            <input class="form-check-input" type="checkbox" id="prof-pub" ${p.isPublished !== false ? 'checked' : ''} />
            <label class="form-check-label small text-light" for="prof-pub">Published</label>
          </div>
        </div>

        <form id="profile-form">
          <div class="row g-4 mb-4 align-items-center">
            <div class="col-auto">
              <div class="rounded-circle overflow-hidden border border-primary border-opacity-50 d-flex align-items-center justify-content-center"
                style="width: 96px; height: 96px; background: #0b101b;">
                ${
                  photoUrl
                    ? `<img id="prof-photo-preview" src="${escapeHtml(photoUrl)}" alt="Profile" style="width:100%;height:100%;object-fit:cover;" />`
                    : `<i class="bi bi-person fs-1 text-secondary"></i>`
                }
              </div>
            </div>
            <div class="col">
              <label class="form-label small text-secondary">Replace Profile Photo (JPG/PNG/WEBP, max 1.5MB)</label>
              <div class="d-flex flex-wrap gap-2">
                <input type="file" id="prof-photo-file" accept="image/jpeg,image/png,image/webp" class="form-control form-control-dark" style="max-width: 300px;" />
                <button type="button" id="prof-photo-reset" class="btn btn-glass btn-sm">Reset to Default Photo</button>
              </div>
            </div>
          </div>

          <div class="row g-3">
            <div class="col-md-6">
              <label class="form-label small text-secondary">Full Name *</label>
              <input type="text" name="name" class="form-control form-control-dark" value="${escapeHtml(p.name || '')}" required />
            </div>
            <div class="col-md-6">
              <label class="form-label small text-secondary">Title *</label>
              <input type="text" name="title" class="form-control form-control-dark" value="${escapeHtml(p.title || '')}" required />
            </div>
            <div class="col-md-6">
              <label class="form-label small text-secondary">College</label>
              <input type="text" name="college" class="form-control form-control-dark" value="${escapeHtml(p.college || '')}" />
            </div>
            <div class="col-md-6">
              <label class="form-label small text-secondary">Location</label>
              <input type="text" name="location" class="form-control form-control-dark" value="${escapeHtml(p.location || '')}" />
            </div>
            <div class="col-md-6">
              <label class="form-label small text-secondary">Email *</label>
              <input type="email" name="email" class="form-control form-control-dark" value="${escapeHtml(p.email || '')}" required />
            </div>
            <div class="col-md-6">
              <label class="form-label small text-secondary">Phone</label>
              <input type="text" name="phone" class="form-control form-control-dark" value="${escapeHtml(p.phone || '')}" />
            </div>
            <div class="col-md-6">
              <label class="form-label small text-secondary">GitHub URL</label>
              <input type="url" name="githubUrl" class="form-control form-control-dark" value="${escapeHtml(p.githubUrl || '')}" />
            </div>
            <div class="col-md-6">
              <label class="form-label small text-secondary">LinkedIn URL</label>
              <input type="url" name="linkedinUrl" class="form-control form-control-dark" value="${escapeHtml(p.linkedinUrl || '')}" />
            </div>
            <div class="col-12">
              <label class="form-label small text-secondary">Introduction</label>
              <textarea name="introduction" rows="3" class="form-control form-control-dark">${escapeHtml(p.introduction || '')}</textarea>
            </div>
          </div>

          <div class="mt-4">
            <button type="submit" class="btn btn-accent px-4">Apply to Draft</button>
          </div>
        </form>
      </div>
    `;
  };

  const renderAboutPanel = (draft) => {
    const a = draft.about || {};
    return `
      <div class="glass-card p-4">
        <div class="d-flex justify-content-between align-items-center mb-4">
          <div>
            <h4 class="fw-bold text-white mb-1">About Me Management</h4>
            <p class="text-secondary small mb-0">Edit biography, career objective, and areas of interest.</p>
          </div>
          <div class="form-check form-switch">
            <input class="form-check-input" type="checkbox" id="about-pub" ${a.isPublished !== false ? 'checked' : ''} />
            <label class="form-check-label small text-light" for="about-pub">Published</label>
          </div>
        </div>
        <form id="about-form" class="d-grid gap-3">
          <div>
            <label class="form-label small text-secondary">Description</label>
            <textarea name="description" rows="4" class="form-control form-control-dark">${escapeHtml(a.description || '')}</textarea>
          </div>
          <div>
            <label class="form-label small text-secondary">Career Objective</label>
            <textarea name="careerObjective" rows="3" class="form-control form-control-dark">${escapeHtml(a.careerObjective || '')}</textarea>
          </div>
          <div>
            <label class="form-label small text-secondary">Areas of Interest (comma-separated)</label>
            <input type="text" name="interests" class="form-control form-control-dark" value="${escapeHtml(
              (a.interests || []).join(', ')
            )}" />
          </div>
          <div>
            <button type="submit" class="btn btn-accent px-4">Apply to Draft</button>
          </div>
        </form>
      </div>
    `;
  };

  const renderEducationPanel = (draft) => {
    const items = (draft.education || [])
      .filter((item) =>
        `${item.college} ${item.degree} ${item.department}`.toLowerCase().includes(searchTerm.toLowerCase())
      )
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

    return `
      <div class="glass-card p-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h4 class="fw-bold text-white mb-1">Education Management</h4>
            <p class="text-secondary small mb-0">Add, edit, or delete academic records.</p>
          </div>
          <button type="button" id="add-edu-btn" class="btn btn-accent btn-sm">
            <i class="bi bi-plus-lg me-1"></i> Add Education
          </button>
        </div>
        <div class="mb-3">
          <input type="search" id="panel-search" class="form-control form-control-dark" style="max-width: 320px;" placeholder="Search education..." value="${escapeHtml(
            searchTerm
          )}" />
        </div>
        <div class="table-responsive">
          <table class="table table-dark-saas align-middle mb-0">
            <thead>
              <tr class="text-secondary small">
                <th>College</th>
                <th>Degree &amp; Dept</th>
                <th>Year</th>
                <th>Score</th>
                <th>Status</th>
                <th class="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${
                items.length === 0
                  ? `<tr><td colspan="6" class="text-center text-secondary py-4">No education records found.</td></tr>`
                  : items
                      .map(
                        (item) => `
                        <tr>
                          <td class="fw-semibold text-white">${escapeHtml(item.college)}<div class="small text-secondary fw-normal">${escapeHtml(
                          item.location || ''
                        )}</div></td>
                          <td>${escapeHtml(item.degree)}<div class="small text-secondary">${escapeHtml(item.department || '')}</div></td>
                          <td class="font-mono-code small">${escapeHtml(item.graduationYear || '—')}</td>
                          <td class="small">${item.cgpa ? `${escapeHtml(item.scoreLabel || 'CGPA')}: ${escapeHtml(item.cgpa)}` : '—'}</td>
                          <td><button type="button" data-toggle-pub="education:${escapeHtml(item.id)}" class="badge border-0 rounded-pill px-3 py-2 ${
                          item.isPublished !== false ? 'bg-success bg-opacity-25 text-success' : 'bg-secondary bg-opacity-25 text-light'
                        }">${item.isPublished !== false ? 'Published' : 'Draft'}</button></td>
                          <td class="text-end">
                            <button type="button" data-edit-edu="${escapeHtml(item.id)}" class="btn btn-glass btn-sm me-1"><i class="bi bi-pencil"></i></button>
                            <button type="button" data-del-item="education:${escapeHtml(item.id)}:${escapeHtml(
                          item.college
                        )}" class="btn btn-outline-danger btn-sm"><i class="bi bi-trash"></i></button>
                          </td>
                        </tr>`
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  };

  const renderSkillsPanel = (draft) => {
    const allSkills = draft.skills || [];
    const categories = ['ALL', ...Array.from(new Set(allSkills.map((s) => s.category).filter(Boolean)))];
    const items = allSkills
      .filter((s) => {
        const matchSearch = `${s.name} ${s.category}`.toLowerCase().includes(searchTerm.toLowerCase());
        const matchCat = filterValue === 'ALL' || s.category === filterValue;
        return matchSearch && matchCat;
      })
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

    return `
      <div class="glass-card p-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h4 class="fw-bold text-white mb-1">Technical Skills Management</h4>
            <p class="text-secondary small mb-0">Organize skills by category and optional proficiency.</p>
          </div>
          <button type="button" id="add-skill-btn" class="btn btn-accent btn-sm">
            <i class="bi bi-plus-lg me-1"></i> Add Skill
          </button>
        </div>
        <div class="d-flex flex-wrap gap-2 mb-3">
          <input type="search" id="panel-search" class="form-control form-control-dark" style="max-width: 260px;" placeholder="Search skills..." value="${escapeHtml(
            searchTerm
          )}" />
          <select id="panel-filter" class="form-select form-select-dark" style="max-width: 220px;">
            ${categories
              .map(
                (c) => `<option value="${escapeHtml(c)}" ${filterValue === c ? 'selected' : ''}>${
                  c === 'ALL' ? 'All Categories' : escapeHtml(c)
                }</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="table-responsive">
          <table class="table table-dark-saas align-middle mb-0">
            <thead>
              <tr class="text-secondary small">
                <th>Skill</th>
                <th>Category</th>
                <th>Proficiency</th>
                <th>Status</th>
                <th class="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${
                items.length === 0
                  ? `<tr><td colspan="5" class="text-center text-secondary py-4">No skills found.</td></tr>`
                  : items
                      .map(
                        (s) => `
                        <tr>
                          <td class="fw-semibold text-white">${escapeHtml(s.name)}</td>
                          <td><span class="tech-chip">${escapeHtml(s.category)}</span></td>
                          <td class="font-mono-code small">${
                            s.proficiency !== null && s.proficiency !== undefined && s.proficiency !== ''
                              ? `${escapeHtml(s.proficiency)}%`
                              : '—'
                          }</td>
                          <td><button type="button" data-toggle-pub="skills:${escapeHtml(s.id)}" class="badge border-0 rounded-pill px-3 py-2 ${
                          s.isPublished !== false ? 'bg-success bg-opacity-25 text-success' : 'bg-secondary bg-opacity-25 text-light'
                        }">${s.isPublished !== false ? 'Published' : 'Draft'}</button></td>
                          <td class="text-end">
                            <button type="button" data-edit-skill="${escapeHtml(s.id)}" class="btn btn-glass btn-sm me-1"><i class="bi bi-pencil"></i></button>
                            <button type="button" data-del-item="skills:${escapeHtml(s.id)}:${escapeHtml(
                          s.name
                        )}" class="btn btn-outline-danger btn-sm"><i class="bi bi-trash"></i></button>
                          </td>
                        </tr>`
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  };

  const renderProjectsPanel = (draft) => {
    const items = (draft.projects || [])
      .filter((p) => {
        const matchSearch = `${p.title} ${p.description} ${(p.technologies || []).join(' ')}`
          .toLowerCase()
          .includes(searchTerm.toLowerCase());
        if (filterValue === 'FEATURED') return matchSearch && p.featured;
        if (filterValue === 'DRAFT') return matchSearch && p.isPublished === false;
        return matchSearch;
      })
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

    return `
      <div class="glass-card p-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h4 class="fw-bold text-white mb-1">Projects Management</h4>
            <p class="text-secondary small mb-0">Add projects, upload thumbnails, mark featured, and reorder.</p>
          </div>
          <button type="button" id="add-proj-btn" class="btn btn-accent btn-sm">
            <i class="bi bi-plus-lg me-1"></i> Add Project
          </button>
        </div>
        <div class="d-flex flex-wrap gap-2 mb-3">
          <input type="search" id="panel-search" class="form-control form-control-dark" style="max-width: 280px;" placeholder="Search projects..." value="${escapeHtml(
            searchTerm
          )}" />
          <select id="panel-filter" class="form-select form-select-dark" style="max-width: 200px;">
            <option value="ALL" ${filterValue === 'ALL' ? 'selected' : ''}>All Projects</option>
            <option value="FEATURED" ${filterValue === 'FEATURED' ? 'selected' : ''}>Featured Only</option>
            <option value="DRAFT" ${filterValue === 'DRAFT' ? 'selected' : ''}>Drafts Only</option>
          </select>
        </div>
        <div class="table-responsive">
          <table class="table table-dark-saas align-middle mb-0">
            <thead>
              <tr class="text-secondary small">
                <th>Order</th>
                <th>Project</th>
                <th>Technologies</th>
                <th>Featured</th>
                <th>Status</th>
                <th class="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${
                items.length === 0
                  ? `<tr><td colspan="6" class="text-center text-secondary py-4">No projects found.</td></tr>`
                  : items
                      .map(
                        (p, idx) => `
                        <tr>
                          <td>
                            <div class="d-flex gap-1">
                              <button type="button" data-move-proj="${escapeHtml(p.id)}:-1" class="btn btn-glass btn-sm py-0 px-1" ${
                          idx === 0 || searchTerm || filterValue !== 'ALL' ? 'disabled' : ''
                        }><i class="bi bi-arrow-up"></i></button>
                              <button type="button" data-move-proj="${escapeHtml(p.id)}:1" class="btn btn-glass btn-sm py-0 px-1" ${
                          idx === items.length - 1 || searchTerm || filterValue !== 'ALL' ? 'disabled' : ''
                        }><i class="bi bi-arrow-down"></i></button>
                            </div>
                          </td>
                          <td>
                            <div class="fw-semibold text-white">${escapeHtml(p.title)}</div>
                            <div class="small text-secondary">${escapeHtml(p.projectType || '')}</div>
                          </td>
                          <td>
                            <div class="d-flex flex-wrap gap-1">${(p.technologies || [])
                              .slice(0, 4)
                              .map((t) => `<span class="tech-chip">${escapeHtml(t)}</span>`)
                              .join('')}</div>
                          </td>
                          <td>
                            <button type="button" data-toggle-feat="${escapeHtml(p.id)}" class="btn btn-sm border-0 ${
                          p.featured ? 'text-warning' : 'text-secondary'
                        }"><i class="bi ${p.featured ? 'bi-star-fill' : 'bi-star'}"></i></button>
                          </td>
                          <td><button type="button" data-toggle-pub="projects:${escapeHtml(p.id)}" class="badge border-0 rounded-pill px-3 py-2 ${
                          p.isPublished !== false ? 'bg-success bg-opacity-25 text-success' : 'bg-secondary bg-opacity-25 text-light'
                        }">${p.isPublished !== false ? 'Published' : 'Draft'}</button></td>
                          <td class="text-end">
                            <button type="button" data-edit-proj="${escapeHtml(p.id)}" class="btn btn-glass btn-sm me-1"><i class="bi bi-pencil"></i></button>
                            <button type="button" data-del-item="projects:${escapeHtml(p.id)}:${escapeHtml(
                          p.title
                        )}" class="btn btn-outline-danger btn-sm"><i class="bi bi-trash"></i></button>
                          </td>
                        </tr>`
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  };

  const renderInternshipsPanel = (draft) => {
    const items = (draft.internships || [])
      .filter((i) => `${i.companyName} ${i.role} ${i.responsibilities}`.toLowerCase().includes(searchTerm.toLowerCase()))
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

    return `
      <div class="glass-card p-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h4 class="fw-bold text-white mb-1">Internship Experience Management</h4>
            <p class="text-secondary small mb-0">Manage companies, roles, durations, and responsibilities.</p>
          </div>
          <button type="button" id="add-intern-btn" class="btn btn-accent btn-sm">
            <i class="bi bi-plus-lg me-1"></i> Add Internship
          </button>
        </div>
        <div class="mb-3">
          <input type="search" id="panel-search" class="form-control form-control-dark" style="max-width: 320px;" placeholder="Search internships..." value="${escapeHtml(
            searchTerm
          )}" />
        </div>
        <div class="table-responsive">
          <table class="table table-dark-saas align-middle mb-0">
            <thead>
              <tr class="text-secondary small">
                <th>Company</th>
                <th>Role</th>
                <th>Duration</th>
                <th>Technologies</th>
                <th>Status</th>
                <th class="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${
                items.length === 0
                  ? `<tr><td colspan="6" class="text-center text-secondary py-4">No internships found.</td></tr>`
                  : items
                      .map(
                        (i) => `
                        <tr>
                          <td class="fw-semibold text-white">${escapeHtml(i.companyName)}<div class="small text-secondary fw-normal">${escapeHtml(
                          i.location || ''
                        )}</div></td>
                          <td>${escapeHtml(i.role)}</td>
                          <td class="font-mono-code small">${escapeHtml(i.duration)}</td>
                          <td><div class="d-flex flex-wrap gap-1">${(i.technologies || [])
                            .map((t) => `<span class="tech-chip">${escapeHtml(t)}</span>`)
                            .join('')}</div></td>
                          <td><button type="button" data-toggle-pub="internships:${escapeHtml(i.id)}" class="badge border-0 rounded-pill px-3 py-2 ${
                          i.isPublished !== false ? 'bg-success bg-opacity-25 text-success' : 'bg-secondary bg-opacity-25 text-light'
                        }">${i.isPublished !== false ? 'Published' : 'Draft'}</button></td>
                          <td class="text-end">
                            <button type="button" data-edit-intern="${escapeHtml(i.id)}" class="btn btn-glass btn-sm me-1"><i class="bi bi-pencil"></i></button>
                            <button type="button" data-del-item="internships:${escapeHtml(i.id)}:${escapeHtml(
                          i.companyName
                        )}" class="btn btn-outline-danger btn-sm"><i class="bi bi-trash"></i></button>
                          </td>
                        </tr>`
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  };

  const renderCertificationsPanel = (draft) => {
    const items = (draft.certifications || [])
      .filter((c) => `${c.name} ${c.issuingOrganization}`.toLowerCase().includes(searchTerm.toLowerCase()))
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

    return `
      <div class="glass-card p-4">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h4 class="fw-bold text-white mb-1">Certifications Management</h4>
            <p class="text-secondary small mb-0">Manage credentials and certificate attachments.</p>
          </div>
          <button type="button" id="add-cert-btn" class="btn btn-accent btn-sm">
            <i class="bi bi-plus-lg me-1"></i> Add Certification
          </button>
        </div>
        <div class="mb-3">
          <input type="search" id="panel-search" class="form-control form-control-dark" style="max-width: 320px;" placeholder="Search certifications..." value="${escapeHtml(
            searchTerm
          )}" />
        </div>
        <div class="table-responsive">
          <table class="table table-dark-saas align-middle mb-0">
            <thead>
              <tr class="text-secondary small">
                <th>Certification</th>
                <th>Issuer</th>
                <th>Date</th>
                <th>Status</th>
                <th class="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${
                items.length === 0
                  ? `<tr><td colspan="5" class="text-center text-secondary py-4">No certifications found.</td></tr>`
                  : items
                      .map(
                        (c) => `
                        <tr>
                          <td class="fw-semibold text-white">${escapeHtml(c.name)}</td>
                          <td>${escapeHtml(c.issuingOrganization)}</td>
                          <td class="small text-secondary">${escapeHtml(c.issueDate || '—')}</td>
                          <td><button type="button" data-toggle-pub="certifications:${escapeHtml(c.id)}" class="badge border-0 rounded-pill px-3 py-2 ${
                          c.isPublished !== false ? 'bg-success bg-opacity-25 text-success' : 'bg-secondary bg-opacity-25 text-light'
                        }">${c.isPublished !== false ? 'Published' : 'Draft'}</button></td>
                          <td class="text-end">
                            <button type="button" data-edit-cert="${escapeHtml(c.id)}" class="btn btn-glass btn-sm me-1"><i class="bi bi-pencil"></i></button>
                            <button type="button" data-del-item="certifications:${escapeHtml(c.id)}:${escapeHtml(
                          c.name
                        )}" class="btn btn-outline-danger btn-sm"><i class="bi bi-trash"></i></button>
                          </td>
                        </tr>`
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  };

  const renderResumePanel = (draft) => {
    const r = draft.resume || {};
    const resumeUrl = safeUrl(r.fileUrl);
    return `
      <div class="d-grid gap-4">
        <div class="glass-card p-4">
          <h4 class="fw-bold text-white mb-1">Resume PDF Management</h4>
          <p class="text-secondary small mb-4">
            Replace your resume PDF (stored in draft/LocalStorage up to 2.5MB, or link to a file inside <code>assets/resume/</code>).
          </p>
          <div class="row g-3 align-items-end">
            <div class="col-md-5">
              <label class="form-label small text-secondary">Upload New Resume PDF</label>
              <input type="file" id="resume-file-input" accept="application/pdf" class="form-control form-control-dark" />
            </div>
            <div class="col-md-4">
              <label class="form-label small text-secondary">Or Custom Path / URL</label>
              <input type="text" id="resume-url-input" class="form-control form-control-dark" value="${escapeHtml(
                r.fileUrl || './assets/resume/Vishnuraj_A_Resume.pdf'
              )}" />
            </div>
            <div class="col-md-3 d-flex gap-2">
              <button type="button" id="resume-save-url-btn" class="btn btn-accent btn-sm flex-grow-1">Update Path</button>
              <button type="button" id="resume-reset-btn" class="btn btn-glass btn-sm" title="Reset to Default PDF">Reset</button>
            </div>
          </div>
          <div class="mt-3 d-flex flex-wrap align-items-center justify-content-between gap-2 pt-3 border-top border-secondary border-opacity-25">
            <div class="small text-light">
              <i class="bi bi-file-earmark-pdf-fill text-danger me-2"></i>
              Active file: <strong>${escapeHtml(r.fileName || 'Vishnuraj_A_Resume.pdf')}</strong>
            </div>
            ${
              resumeUrl
                ? `<a href="${escapeHtml(resumeUrl)}" download="${escapeHtml(
                    r.fileName || 'Vishnuraj_A_Resume.pdf'
                  )}" class="btn btn-glass btn-sm"><i class="bi bi-download me-1"></i>Download PDF</a>`
                : ''
            }
          </div>
        </div>
        ${
          resumeUrl
            ? `<div class="glass-card p-4">
                <h5 class="fw-bold text-white mb-3">Live Resume Preview</h5>
                <iframe src="${escapeHtml(resumeUrl)}" title="Resume Preview" style="width:100%;height:65vh;border:none;border-radius:12px;background:#fff;"></iframe>
              </div>`
            : ''
        }
      </div>
    `;
  };

  const renderMessagesPanel = () => {
    const all = Store.getMessages();
    const filtered = all.filter((m) => {
      const matchSearch = `${m.senderName} ${m.email} ${m.subject} ${m.message}`
        .toLowerCase()
        .includes(searchTerm.toLowerCase());
      if (filterValue === 'UNREAD') return matchSearch && !m.isRead;
      if (filterValue === 'READ') return matchSearch && m.isRead;
      return matchSearch;
    });

    return `
      <div class="glass-card p-4">
        <div class="mb-4">
          <h4 class="fw-bold text-white mb-1">Contact Submissions</h4>
          <p class="text-secondary small mb-0">Messages submitted through the public contact form (saved in LocalStorage).</p>
        </div>
        <div class="d-flex flex-wrap gap-2 mb-4">
          <input type="search" id="panel-search" class="form-control form-control-dark" style="max-width: 280px;" placeholder="Search messages..." value="${escapeHtml(
            searchTerm
          )}" />
          <select id="panel-filter" class="form-select form-select-dark" style="max-width: 180px;">
            <option value="ALL" ${filterValue === 'ALL' ? 'selected' : ''}>All Messages</option>
            <option value="UNREAD" ${filterValue === 'UNREAD' ? 'selected' : ''}>Unread Only</option>
            <option value="READ" ${filterValue === 'READ' ? 'selected' : ''}>Read Only</option>
          </select>
        </div>
        ${
          filtered.length === 0
            ? `<div class="text-center text-secondary py-5"><i class="bi bi-inbox display-5 d-block mb-2"></i>No messages found.</div>`
            : `<div class="d-grid gap-3">
                ${filtered
                  .map(
                    (m) => `
                    <div class="p-4 rounded-4" style="background: ${
                      m.isRead ? 'rgba(255,255,255,0.02)' : 'rgba(59,130,246,0.08)'
                    }; border: 1px solid ${m.isRead ? 'rgba(255,255,255,0.08)' : 'rgba(59,130,246,0.35)'};">
                      <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                        <div>
                          <div class="d-flex align-items-center gap-2">
                            <h5 class="fw-bold text-white mb-0">${escapeHtml(m.senderName)}</h5>
                            ${!m.isRead ? '<span class="badge bg-primary rounded-pill">New</span>' : ''}
                          </div>
                          <a href="mailto:${escapeHtml(m.email)}" class="small text-info text-decoration-none">${escapeHtml(m.email)}</a>
                        </div>
                        <div class="d-flex align-items-center gap-2">
                          <span class="small text-secondary font-mono-code">${escapeHtml(new Date(m.createdAt).toLocaleString())}</span>
                          <button type="button" data-msg-read="${escapeHtml(m.id)}" class="btn btn-glass btn-sm">${
                      m.isRead ? 'Mark Unread' : 'Mark Read'
                    }</button>
                          <button type="button" data-msg-del="${escapeHtml(m.id)}" class="btn btn-outline-danger btn-sm"><i class="bi bi-trash"></i></button>
                        </div>
                      </div>
                      ${m.subject ? `<div class="small fw-semibold text-light mb-1">${escapeHtml(m.subject)}</div>` : ''}
                      <p class="text-secondary mb-0" style="white-space: pre-wrap;">${escapeHtml(m.message)}</p>
                    </div>`
                  )
                  .join('')}
              </div>`
        }
      </div>
    `;
  };

  const renderSettingsPanel = (draft) => {
    const s = draft.settings || {};
    const vis = s.visibleSections || {};
    const soc = s.socialLinks || {};
    const sectionList = [
      ['hero', 'Hero Section'],
      ['about', 'About Me'],
      ['education', 'Education'],
      ['skills', 'Technical Skills'],
      ['projects', 'Projects'],
      ['internships', 'Internships'],
      ['certifications', 'Certifications'],
      ['contact', 'Contact Form'],
    ];

    return `
      <div class="d-grid gap-4">
        <form id="settings-form" class="glass-card p-4">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
            <div>
              <h4 class="fw-bold text-white mb-1">Website Settings &amp; Social Links</h4>
              <p class="text-secondary small mb-0">Customize branding, accent colors, social links, and section visibility.</p>
            </div>
            <div class="form-check form-switch">
              <input class="form-check-input" type="checkbox" id="set-pub" ${s.portfolioPublished !== false ? 'checked' : ''} />
              <label class="form-check-label small text-light" for="set-pub">Portfolio Live</label>
            </div>
          </div>

          <div class="row g-3 mb-4">
            <div class="col-md-6">
              <label class="form-label small text-secondary">Site Title</label>
              <input type="text" name="siteTitle" class="form-control form-control-dark" value="${escapeHtml(s.siteTitle || '')}" />
            </div>
            <div class="col-md-6">
              <label class="form-label small text-secondary">Footer Text</label>
              <input type="text" name="footerText" class="form-control form-control-dark" value="${escapeHtml(s.footerText || '')}" />
            </div>
            <div class="col-md-3 col-6">
              <label class="form-label small text-secondary">Primary Accent</label>
              <input type="color" name="accentColor" class="form-control form-control-color bg-dark border-secondary" value="${escapeHtml(
                s.accentColor || '#3b82f6'
              )}" />
            </div>
            <div class="col-md-3 col-6">
              <label class="form-label small text-secondary">Secondary Accent</label>
              <input type="color" name="accentSecondary" class="form-control form-control-color bg-dark border-secondary" value="${escapeHtml(
                s.accentSecondary || '#8b5cf6'
              )}" />
            </div>
            <div class="col-md-3">
              <label class="form-label small text-secondary">Upload Logo</label>
              <input type="file" id="set-logo-file" accept="image/*" class="form-control form-control-dark" />
              ${s.logoUrl ? `<button type="button" id="clear-logo-btn" class="btn btn-outline-danger btn-sm py-0 mt-1">Remove Logo</button>` : ''}
            </div>
            <div class="col-md-3">
              <label class="form-label small text-secondary">Upload Favicon</label>
              <input type="file" id="set-fav-file" accept="image/*" class="form-control form-control-dark" />
              ${s.faviconUrl ? `<button type="button" id="clear-fav-btn" class="btn btn-outline-danger btn-sm py-0 mt-1">Remove Favicon</button>` : ''}
            </div>
          </div>

          <h6 class="fw-bold text-white mb-3">Social Links</h6>
          <div class="row g-3 mb-4">
            <div class="col-md-6">
              <label class="form-label small text-secondary">GitHub</label>
              <input type="url" name="github" class="form-control form-control-dark" value="${escapeHtml(soc.github || '')}" />
            </div>
            <div class="col-md-6">
              <label class="form-label small text-secondary">LinkedIn</label>
              <input type="url" name="linkedin" class="form-control form-control-dark" value="${escapeHtml(soc.linkedin || '')}" />
            </div>
            <div class="col-md-6">
              <label class="form-label small text-secondary">Twitter / X</label>
              <input type="url" name="twitter" class="form-control form-control-dark" value="${escapeHtml(soc.twitter || '')}" />
            </div>
            <div class="col-md-6">
              <label class="form-label small text-secondary">Contact Email</label>
              <input type="email" name="email" class="form-control form-control-dark" value="${escapeHtml(soc.email || '')}" />
            </div>
          </div>

          <h6 class="fw-bold text-white mb-3">Section Visibility</h6>
          <div class="row g-2 mb-4">
            ${sectionList
              .map(
                ([key, label]) => `
                <div class="col-6 col-md-3">
                  <div class="form-check form-switch p-2 rounded-3 bg-white bg-opacity-5 ps-5">
                    <input class="form-check-input sec-vis-toggle" type="checkbox" id="vis-${key}" data-sec="${key}" ${
                  vis[key] !== false ? 'checked' : ''
                } />
                    <label class="form-check-label small text-light" for="vis-${key}">${escapeHtml(label)}</label>
                  </div>
                </div>`
              )
              .join('')}
          </div>

          <button type="submit" class="btn btn-accent px-4">Apply Settings to Draft</button>
        </form>

        <div class="row g-4">
          <div class="col-lg-7">
            <form id="passcode-form" class="glass-card p-4 h-100">
              <h5 class="fw-bold text-white mb-1">Admin Passcode</h5>
              <p class="text-secondary small mb-3">Change your static admin portal passcode (stored in LocalStorage).</p>
              <div class="row g-2">
                <div class="col-md-6">
                  <input type="password" name="currentPasscode" class="form-control form-control-dark" placeholder="Current passcode" required />
                </div>
                <div class="col-md-6">
                  <input type="password" name="newPasscode" class="form-control form-control-dark" placeholder="New passcode (min 4 chars)" required />
                </div>
              </div>
              <button type="submit" class="btn btn-glass btn-sm mt-3">Update Passcode</button>
            </form>
          </div>
          <div class="col-lg-5">
            <div class="glass-card p-4 h-100 d-flex flex-column justify-content-between">
              <div>
                <h5 class="fw-bold text-white mb-1">Reset LocalStorage</h5>
                <p class="text-secondary small mb-3">Clear all local overrides and reload directly from <code>data/portfolio-data.json</code>.</p>
              </div>
              <button type="button" id="reset-storage-btn" class="btn btn-outline-danger btn-sm">
                Reset to Repository JSON
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  };

  // ==================== MODAL EDITORS ====================

  const openCrudModal = ({ title, bodyHtml, onSubmit }) => {
    document.getElementById('crud-modal-title').textContent = title;
    document.getElementById('crud-modal-body').innerHTML = bodyHtml;
    const form = document.getElementById('crud-modal-form');
    form.onsubmit = (e) => {
      e.preventDefault();
      onSubmit(new FormData(form), form);
    };
    crudModalInst.show();
  };

  const openEducationModal = (item = null) => {
    const isEdit = Boolean(item);
    openCrudModal({
      title: isEdit ? 'Edit Education' : 'Add Education',
      bodyHtml: `
        <div class="row g-3">
          <div class="col-md-8">
            <label class="form-label small text-secondary">College Name *</label>
            <input type="text" name="college" class="form-control form-control-dark" value="${escapeHtml(item?.college || '')}" required />
          </div>
          <div class="col-md-4">
            <label class="form-label small text-secondary">Degree *</label>
            <input type="text" name="degree" class="form-control form-control-dark" value="${escapeHtml(item?.degree || '')}" required />
          </div>
          <div class="col-md-6">
            <label class="form-label small text-secondary">Department</label>
            <input type="text" name="department" class="form-control form-control-dark" value="${escapeHtml(item?.department || '')}" />
          </div>
          <div class="col-md-6">
            <label class="form-label small text-secondary">Location</label>
            <input type="text" name="location" class="form-control form-control-dark" value="${escapeHtml(item?.location || '')}" />
          </div>
          <div class="col-md-4">
            <label class="form-label small text-secondary">Graduation Year</label>
            <input type="text" name="graduationYear" class="form-control form-control-dark" value="${escapeHtml(item?.graduationYear || '')}" />
          </div>
          <div class="col-md-4">
            <label class="form-label small text-secondary">Score Label</label>
            <select name="scoreLabel" class="form-select form-select-dark">
              <option value="CGPA" ${(item?.scoreLabel || 'CGPA') === 'CGPA' ? 'selected' : ''}>CGPA</option>
              <option value="Percentage" ${item?.scoreLabel === 'Percentage' ? 'selected' : ''}>Percentage</option>
              <option value="GPA" ${item?.scoreLabel === 'GPA' ? 'selected' : ''}>GPA</option>
            </select>
          </div>
          <div class="col-md-4">
            <label class="form-label small text-secondary">CGPA / Score (Optional)</label>
            <input type="text" name="cgpa" class="form-control form-control-dark" value="${escapeHtml(item?.cgpa || '')}" />
          </div>
          <div class="col-md-4">
            <label class="form-label small text-secondary">Display Order</label>
            <input type="number" name="displayOrder" class="form-control form-control-dark" value="${
              item?.displayOrder ?? (getDraft().education?.length || 0) + 1
            }" />
          </div>
          <div class="col-md-8 d-flex align-items-end">
            <div class="form-check form-switch mb-2">
              <input class="form-check-input" type="checkbox" name="isPublished" id="m-edu-pub" ${
                item?.isPublished !== false ? 'checked' : ''
              } />
              <label class="form-check-label small text-light" for="m-edu-pub">Published</label>
            </div>
          </div>
        </div>
      `,
      onSubmit: (fd, form) => {
        const college = String(fd.get('college') || '').trim();
        const degree = String(fd.get('degree') || '').trim();
        if (!college || !degree) {
          showToast('College and degree are required.', 'error');
          return;
        }
        const record = {
          ...(item || {}),
          college,
          degree,
          department: String(fd.get('department') || '').trim(),
          location: String(fd.get('location') || '').trim(),
          graduationYear: String(fd.get('graduationYear') || '').trim(),
          scoreLabel: String(fd.get('scoreLabel') || 'CGPA'),
          cgpa: String(fd.get('cgpa') || '').trim(),
          displayOrder: Number(fd.get('displayOrder')) || 0,
          isPublished: form.querySelector('#m-edu-pub').checked,
        };
        applyDraftMutation(
          (d) => Store.upsertCollectionItem(d, 'education', record, 'edu'),
          `${isEdit ? 'Updated' : 'Added'} education: ${college}`
        );
        crudModalInst.hide();
        showToast(`Education ${isEdit ? 'updated' : 'added'} in draft.`);
      },
    });
  };

  const openSkillModal = (item = null) => {
    const isEdit = Boolean(item);
    openCrudModal({
      title: isEdit ? 'Edit Skill' : 'Add Skill',
      bodyHtml: `
        <div class="d-grid gap-3">
          <div>
            <label class="form-label small text-secondary">Skill Name *</label>
            <input type="text" name="name" class="form-control form-control-dark" value="${escapeHtml(item?.name || '')}" required />
          </div>
          <div>
            <label class="form-label small text-secondary">Category *</label>
            <input type="text" name="category" class="form-control form-control-dark" value="${escapeHtml(
              item?.category || 'Programming Languages'
            )}" required />
          </div>
          <div class="row g-3">
            <div class="col-6">
              <label class="form-label small text-secondary">Proficiency % (Optional)</label>
              <input type="number" min="0" max="100" name="proficiency" class="form-control form-control-dark" value="${
                item?.proficiency ?? ''
              }" />
            </div>
            <div class="col-6">
              <label class="form-label small text-secondary">Display Order</label>
              <input type="number" name="displayOrder" class="form-control form-control-dark" value="${
                item?.displayOrder ?? (getDraft().skills?.length || 0) + 1
              }" />
            </div>
          </div>
          <div class="form-check form-switch">
            <input class="form-check-input" type="checkbox" id="m-skill-pub" ${item?.isPublished !== false ? 'checked' : ''} />
            <label class="form-check-label small text-light" for="m-skill-pub">Published</label>
          </div>
        </div>
      `,
      onSubmit: (fd, form) => {
        const name = String(fd.get('name') || '').trim();
        const category = String(fd.get('category') || '').trim();
        if (!name || !category) {
          showToast('Skill name and category are required.', 'error');
          return;
        }
        const profRaw = String(fd.get('proficiency') || '').trim();
        const record = {
          ...(item || {}),
          name,
          category,
          proficiency: profRaw === '' ? null : Math.min(100, Math.max(0, Number(profRaw))),
          displayOrder: Number(fd.get('displayOrder')) || 0,
          isPublished: form.querySelector('#m-skill-pub').checked,
        };
        applyDraftMutation(
          (d) => Store.upsertCollectionItem(d, 'skills', record, 'skill'),
          `${isEdit ? 'Updated' : 'Added'} skill: ${name}`
        );
        crudModalInst.hide();
        showToast(`Skill ${isEdit ? 'updated' : 'added'} in draft.`);
      },
    });
  };

  const openProjectModal = (item = null) => {
    const isEdit = Boolean(item);
    let pendingThumbUrl = item?.thumbnailUrl || '';

    openCrudModal({
      title: isEdit ? 'Edit Project' : 'Add Project',
      bodyHtml: `
        <div class="row g-3">
          <div class="col-md-8">
            <label class="form-label small text-secondary">Project Title *</label>
            <input type="text" name="title" class="form-control form-control-dark" value="${escapeHtml(item?.title || '')}" required />
          </div>
          <div class="col-md-4">
            <label class="form-label small text-secondary">Project Type</label>
            <input type="text" name="projectType" class="form-control form-control-dark" value="${escapeHtml(
              item?.projectType || 'Academic Project'
            )}" />
          </div>
          <div class="col-12">
            <label class="form-label small text-secondary">Description *</label>
            <textarea name="description" rows="3" class="form-control form-control-dark" required>${escapeHtml(
              item?.description || ''
            )}</textarea>
          </div>
          <div class="col-12">
            <label class="form-label small text-secondary">Technologies (comma-separated)</label>
            <input type="text" name="technologies" class="form-control form-control-dark" value="${escapeHtml(
              (item?.technologies || []).join(', ')
            )}" />
          </div>
          <div class="col-md-6">
            <label class="form-label small text-secondary">GitHub URL</label>
            <input type="url" name="githubUrl" class="form-control form-control-dark" value="${escapeHtml(item?.githubUrl || '')}" />
          </div>
          <div class="col-md-6">
            <label class="form-label small text-secondary">Live Demo URL</label>
            <input type="url" name="liveDemoUrl" class="form-control form-control-dark" value="${escapeHtml(item?.liveDemoUrl || '')}" />
          </div>
          <div class="col-md-8">
            <label class="form-label small text-secondary">Thumbnail Image (Optional, max 1.5MB)</label>
            <input type="file" id="m-proj-thumb" accept="image/jpeg,image/png,image/webp" class="form-control form-control-dark" />
            ${
              pendingThumbUrl
                ? `<button type="button" id="m-proj-clear-thumb" class="btn btn-outline-danger btn-sm py-0 mt-1">Remove Thumbnail</button>`
                : ''
            }
          </div>
          <div class="col-md-4">
            <label class="form-label small text-secondary">Display Order</label>
            <input type="number" name="displayOrder" class="form-control form-control-dark" value="${
              item?.displayOrder ?? (getDraft().projects?.length || 0) + 1
            }" />
          </div>
          <div class="col-12 d-flex gap-4">
            <div class="form-check form-switch">
              <input class="form-check-input" type="checkbox" id="m-proj-feat" ${item?.featured ? 'checked' : ''} />
              <label class="form-check-label small text-light" for="m-proj-feat">Featured</label>
            </div>
            <div class="form-check form-switch">
              <input class="form-check-input" type="checkbox" id="m-proj-pub" ${item?.isPublished !== false ? 'checked' : ''} />
              <label class="form-check-label small text-light" for="m-proj-pub">Published</label>
            </div>
          </div>
        </div>
      `,
      onSubmit: (fd, form) => {
        const title = String(fd.get('title') || '').trim();
        const description = String(fd.get('description') || '').trim();
        if (!title || !description) {
          showToast('Project title and description are required.', 'error');
          return;
        }
        const technologies = String(fd.get('technologies') || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);

        const record = {
          ...(item || {}),
          title,
          projectType: String(fd.get('projectType') || 'Academic Project').trim(),
          description,
          technologies,
          githubUrl: String(fd.get('githubUrl') || '').trim(),
          liveDemoUrl: String(fd.get('liveDemoUrl') || '').trim(),
          thumbnailUrl: pendingThumbUrl,
          featured: form.querySelector('#m-proj-feat').checked,
          displayOrder: Number(fd.get('displayOrder')) || 0,
          isPublished: form.querySelector('#m-proj-pub').checked,
        };
        applyDraftMutation(
          (d) => Store.upsertCollectionItem(d, 'projects', record, 'proj'),
          `${isEdit ? 'Updated' : 'Added'} project: ${title}`
        );
        crudModalInst.hide();
        showToast(`Project ${isEdit ? 'updated' : 'added'} in draft.`);
      },
    });

    const thumbInput = document.getElementById('m-proj-thumb');
    thumbInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        pendingThumbUrl = await Store.readFileAsDataUrl(file, {
          allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
          maxBytes: 1.5 * 1024 * 1024,
        });
        showToast('Thumbnail ready. Click Save to apply.', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('m-proj-clear-thumb')?.addEventListener('click', () => {
      pendingThumbUrl = '';
      showToast('Thumbnail cleared. Click Save to apply.', 'info');
    });
  };

  const openInternshipModal = (item = null) => {
    const isEdit = Boolean(item);
    openCrudModal({
      title: isEdit ? 'Edit Internship' : 'Add Internship',
      bodyHtml: `
        <div class="row g-3">
          <div class="col-md-6">
            <label class="form-label small text-secondary">Company Name *</label>
            <input type="text" name="companyName" class="form-control form-control-dark" value="${escapeHtml(
              item?.companyName || ''
            )}" required />
          </div>
          <div class="col-md-6">
            <label class="form-label small text-secondary">Role *</label>
            <input type="text" name="role" class="form-control form-control-dark" value="${escapeHtml(item?.role || '')}" required />
          </div>
          <div class="col-md-4">
            <label class="form-label small text-secondary">Duration *</label>
            <input type="text" name="duration" class="form-control form-control-dark" value="${escapeHtml(item?.duration || '')}" required />
          </div>
          <div class="col-md-4">
            <label class="form-label small text-secondary">Location</label>
            <input type="text" name="location" class="form-control form-control-dark" value="${escapeHtml(item?.location || '')}" />
          </div>
          <div class="col-md-4">
            <label class="form-label small text-secondary">Display Order</label>
            <input type="number" name="displayOrder" class="form-control form-control-dark" value="${
              item?.displayOrder ?? (getDraft().internships?.length || 0) + 1
            }" />
          </div>
          <div class="col-12">
            <label class="form-label small text-secondary">Responsibilities *</label>
            <textarea name="responsibilities" rows="3" class="form-control form-control-dark" required>${escapeHtml(
              item?.responsibilities || ''
            )}</textarea>
          </div>
          <div class="col-12">
            <label class="form-label small text-secondary">Technologies (comma-separated)</label>
            <input type="text" name="technologies" class="form-control form-control-dark" value="${escapeHtml(
              (item?.technologies || []).join(', ')
            )}" />
          </div>
          <div class="col-12">
            <div class="form-check form-switch">
              <input class="form-check-input" type="checkbox" id="m-int-pub" ${item?.isPublished !== false ? 'checked' : ''} />
              <label class="form-check-label small text-light" for="m-int-pub">Published</label>
            </div>
          </div>
        </div>
      `,
      onSubmit: (fd, form) => {
        const companyName = String(fd.get('companyName') || '').trim();
        const role = String(fd.get('role') || '').trim();
        const duration = String(fd.get('duration') || '').trim();
        const responsibilities = String(fd.get('responsibilities') || '').trim();
        if (!companyName || !role || !duration || !responsibilities) {
          showToast('Company, role, duration, and responsibilities are required.', 'error');
          return;
        }
        const technologies = String(fd.get('technologies') || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);

        const record = {
          ...(item || {}),
          companyName,
          role,
          duration,
          location: String(fd.get('location') || '').trim(),
          responsibilities,
          technologies,
          displayOrder: Number(fd.get('displayOrder')) || 0,
          isPublished: form.querySelector('#m-int-pub').checked,
        };
        applyDraftMutation(
          (d) => Store.upsertCollectionItem(d, 'internships', record, 'intern'),
          `${isEdit ? 'Updated' : 'Added'} internship: ${companyName}`
        );
        crudModalInst.hide();
        showToast(`Internship ${isEdit ? 'updated' : 'added'} in draft.`);
      },
    });
  };

  const openCertModal = (item = null) => {
    const isEdit = Boolean(item);
    let pendingFileUrl = item?.fileUrl || '';
    let pendingMime = item?.fileMimeType || '';

    openCrudModal({
      title: isEdit ? 'Edit Certification' : 'Add Certification',
      bodyHtml: `
        <div class="row g-3">
          <div class="col-md-6">
            <label class="form-label small text-secondary">Certification Name *</label>
            <input type="text" name="name" class="form-control form-control-dark" value="${escapeHtml(item?.name || '')}" required />
          </div>
          <div class="col-md-6">
            <label class="form-label small text-secondary">Issuing Organization *</label>
            <input type="text" name="issuingOrganization" class="form-control form-control-dark" value="${escapeHtml(
              item?.issuingOrganization || ''
            )}" required />
          </div>
          <div class="col-md-4">
            <label class="form-label small text-secondary">Issue Date</label>
            <input type="text" name="issueDate" class="form-control form-control-dark" value="${escapeHtml(item?.issueDate || '')}" />
          </div>
          <div class="col-md-8">
            <label class="form-label small text-secondary">Credential URL</label>
            <input type="url" name="credentialUrl" class="form-control form-control-dark" value="${escapeHtml(
              item?.credentialUrl || ''
            )}" />
          </div>
          <div class="col-md-8">
            <label class="form-label small text-secondary">Certificate Image/PDF (Optional, max 2MB)</label>
            <input type="file" id="m-cert-file" accept="image/jpeg,image/png,image/webp,application/pdf" class="form-control form-control-dark" />
            ${
              pendingFileUrl
                ? `<button type="button" id="m-cert-clear" class="btn btn-outline-danger btn-sm py-0 mt-1">Remove File</button>`
                : ''
            }
          </div>
          <div class="col-md-4">
            <label class="form-label small text-secondary">Display Order</label>
            <input type="number" name="displayOrder" class="form-control form-control-dark" value="${
              item?.displayOrder ?? (getDraft().certifications?.length || 0) + 1
            }" />
          </div>
          <div class="col-12">
            <div class="form-check form-switch">
              <input class="form-check-input" type="checkbox" id="m-cert-pub" ${item?.isPublished !== false ? 'checked' : ''} />
              <label class="form-check-label small text-light" for="m-cert-pub">Published</label>
            </div>
          </div>
        </div>
      `,
      onSubmit: (fd, form) => {
        const name = String(fd.get('name') || '').trim();
        const issuingOrganization = String(fd.get('issuingOrganization') || '').trim();
        if (!name || !issuingOrganization) {
          showToast('Certification name and issuer are required.', 'error');
          return;
        }
        const record = {
          ...(item || {}),
          name,
          issuingOrganization,
          issueDate: String(fd.get('issueDate') || '').trim(),
          credentialUrl: String(fd.get('credentialUrl') || '').trim(),
          fileUrl: pendingFileUrl,
          fileMimeType: pendingMime,
          displayOrder: Number(fd.get('displayOrder')) || 0,
          isPublished: form.querySelector('#m-cert-pub').checked,
        };
        applyDraftMutation(
          (d) => Store.upsertCollectionItem(d, 'certifications', record, 'cert'),
          `${isEdit ? 'Updated' : 'Added'} certification: ${name}`
        );
        crudModalInst.hide();
        showToast(`Certification ${isEdit ? 'updated' : 'added'} in draft.`);
      },
    });

    document.getElementById('m-cert-file')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        pendingFileUrl = await Store.readFileAsDataUrl(file, {
          allowedTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
          maxBytes: 2 * 1024 * 1024,
        });
        pendingMime = file.type;
        showToast('Certificate file ready. Click Save to apply.', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('m-cert-clear')?.addEventListener('click', () => {
      pendingFileUrl = '';
      pendingMime = '';
      showToast('Attachment cleared. Click Save to apply.', 'info');
    });
  };

  // ==================== EVENT BINDING ====================

  const renderActivePanel = () => {
    const draft = getDraft();
    const container = document.getElementById('admin-main-content');

    switch (activeTab) {
      case 'overview':
        container.innerHTML = renderOverviewPanel(draft);
        break;
      case 'profile':
        container.innerHTML = renderProfilePanel(draft);
        break;
      case 'about':
        container.innerHTML = renderAboutPanel(draft);
        break;
      case 'education':
        container.innerHTML = renderEducationPanel(draft);
        break;
      case 'skills':
        container.innerHTML = renderSkillsPanel(draft);
        break;
      case 'projects':
        container.innerHTML = renderProjectsPanel(draft);
        break;
      case 'internships':
        container.innerHTML = renderInternshipsPanel(draft);
        break;
      case 'certifications':
        container.innerHTML = renderCertificationsPanel(draft);
        break;
      case 'resume':
        container.innerHTML = renderResumePanel(draft);
        break;
      case 'messages':
        container.innerHTML = renderMessagesPanel();
        break;
      case 'settings':
        container.innerHTML = renderSettingsPanel(draft);
        break;
      default:
        container.innerHTML = '';
    }

    bindPanelEvents();
  };

  const bindPanelEvents = () => {
    document.querySelectorAll('[data-go-tab]').forEach((el) => {
      el.addEventListener('click', () => {
        activeTab = el.getAttribute('data-go-tab');
        searchTerm = '';
        filterValue = 'ALL';
        renderSidebar();
        updateTopbarState();
        renderActivePanel();
      });
    });

    document.getElementById('ov-export-btn')?.addEventListener('click', handleExportJson);
    document.getElementById('ov-import-btn')?.addEventListener('click', () =>
      document.getElementById('import-json-input').click()
    );
    document.getElementById('ov-github-guide-btn')?.addEventListener('click', () => githubModalInst.show());

    const searchInput = document.getElementById('panel-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const cursor = e.target.selectionStart;
        searchTerm = e.target.value;
        renderActivePanel();
        const nextInput = document.getElementById('panel-search');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(cursor, cursor);
        }
      });
    }

    document.getElementById('panel-filter')?.addEventListener('change', (e) => {
      filterValue = e.target.value;
      renderActivePanel();
    });

    // Profile events
    const profForm = document.getElementById('profile-form');
    if (profForm) {
      document.getElementById('prof-photo-file')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await Store.readFileAsDataUrl(file, {
            allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
            maxBytes: 1.5 * 1024 * 1024,
          });
          applyDraftMutation((d) => {
            d.profile.photoUrl = dataUrl;
            return d;
          }, 'Updated profile photo');
          showToast('Profile photo updated in draft.');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      document.getElementById('prof-photo-reset')?.addEventListener('click', () => {
        applyDraftMutation((d) => {
          d.profile.photoUrl = './assets/images/profile-photo.jpg';
          return d;
        }, 'Reset profile photo');
        showToast('Profile photo reset to default.');
      });

      profForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(profForm);
        const name = String(fd.get('name') || '').trim();
        const title = String(fd.get('title') || '').trim();
        const email = String(fd.get('email') || '').trim();
        if (!name || !title || !email) {
          showToast('Name, title, and email are required.', 'error');
          return;
        }
        const isPub = document.getElementById('prof-pub').checked;
        applyDraftMutation((d) => {
          d.profile = {
            ...d.profile,
            name,
            title,
            college: String(fd.get('college') || '').trim(),
            location: String(fd.get('location') || '').trim(),
            email,
            phone: String(fd.get('phone') || '').trim(),
            githubUrl: String(fd.get('githubUrl') || '').trim(),
            linkedinUrl: String(fd.get('linkedinUrl') || '').trim(),
            introduction: String(fd.get('introduction') || '').trim(),
            isPublished: isPub,
          };
          return d;
        }, 'Updated profile details');
        showToast('Profile saved to draft.');
      });
    }

    // About events
    const aboutForm = document.getElementById('about-form');
    if (aboutForm) {
      aboutForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(aboutForm);
        const interests = String(fd.get('interests') || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const isPub = document.getElementById('about-pub').checked;
        applyDraftMutation((d) => {
          d.about = {
            description: String(fd.get('description') || '').trim(),
            careerObjective: String(fd.get('careerObjective') || '').trim(),
            interests,
            isPublished: isPub,
          };
          return d;
        }, 'Updated About section');
        showToast('About Me saved to draft.');
      });
    }

    // Add / Edit CRUD triggers
    document.getElementById('add-edu-btn')?.addEventListener('click', () => openEducationModal());
    document.querySelectorAll('[data-edit-edu]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const item = getDraft().education.find((x) => x.id === btn.getAttribute('data-edit-edu'));
        if (item) openEducationModal(item);
      })
    );

    document.getElementById('add-skill-btn')?.addEventListener('click', () => openSkillModal());
    document.querySelectorAll('[data-edit-skill]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const item = getDraft().skills.find((x) => x.id === btn.getAttribute('data-edit-skill'));
        if (item) openSkillModal(item);
      })
    );

    document.getElementById('add-proj-btn')?.addEventListener('click', () => openProjectModal());
    document.querySelectorAll('[data-edit-proj]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const item = getDraft().projects.find((x) => x.id === btn.getAttribute('data-edit-proj'));
        if (item) openProjectModal(item);
      })
    );

    document.getElementById('add-intern-btn')?.addEventListener('click', () => openInternshipModal());
    document.querySelectorAll('[data-edit-intern]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const item = getDraft().internships.find((x) => x.id === btn.getAttribute('data-edit-intern'));
        if (item) openInternshipModal(item);
      })
    );

    document.getElementById('add-cert-btn')?.addEventListener('click', () => openCertModal());
    document.querySelectorAll('[data-edit-cert]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const item = getDraft().certifications.find((x) => x.id === btn.getAttribute('data-edit-cert'));
        if (item) openCertModal(item);
      })
    );

    // Reorder / Feature / Toggle Publish / Delete
    document.querySelectorAll('[data-move-proj]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const [id, dir] = btn.getAttribute('data-move-proj').split(':');
        applyDraftMutation(
          (d) => Store.reorderCollectionItem(d, 'projects', id, Number(dir)),
          'Reordered projects'
        );
      })
    );

    document.querySelectorAll('[data-toggle-feat]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-toggle-feat');
        applyDraftMutation((d) => {
          d.projects = d.projects.map((p) => (p.id === id ? { ...p, featured: !p.featured } : p));
          return d;
        }, 'Toggled project featured');
      })
    );

    document.querySelectorAll('[data-toggle-pub]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const [col, id] = btn.getAttribute('data-toggle-pub').split(':');
        applyDraftMutation((d) => {
          d[col] = (d[col] || []).map((item) =>
            item.id === id ? { ...item, isPublished: item.isPublished === false } : item
          );
          return d;
        }, `Toggled ${col} publish state`);
      })
    );

    document.querySelectorAll('[data-del-item]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const [col, id, ...labelParts] = btn.getAttribute('data-del-item').split(':');
        const label = labelParts.join(':');
        askConfirm({
          title: 'Confirm Delete',
          message: `Delete "${label}" from draft?`,
          confirmLabel: 'Delete',
          onConfirm: () => {
            applyDraftMutation(
              (d) => Store.deleteCollectionItem(d, col, id),
              `Deleted ${label}`
            );
            showToast(`Deleted "${label}" from draft.`);
          },
        });
      })
    );

    // Resume panel events
    document.getElementById('resume-file-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await Store.readFileAsDataUrl(file, {
          allowedTypes: ['application/pdf'],
          maxBytes: 2.5 * 1024 * 1024,
        });
        applyDraftMutation((d) => {
          d.resume = {
            fileName: file.name,
            fileUrl: dataUrl,
            uploadedAt: new Date().toISOString(),
          };
          return d;
        }, `Replaced resume: ${file.name}`);
        showToast('Resume PDF updated in draft.');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('resume-save-url-btn')?.addEventListener('click', () => {
      const url = document.getElementById('resume-url-input').value.trim();
      if (!url) {
        showToast('Please enter a valid PDF path or URL.', 'error');
        return;
      }
      const fileName = url.split('/').pop()?.split('?')[0] || 'Resume.pdf';
      applyDraftMutation((d) => {
        d.resume = {
          fileName: fileName.endsWith('.pdf') ? fileName : 'Vishnuraj_A_Resume.pdf',
          fileUrl: url,
          uploadedAt: new Date().toISOString(),
        };
        return d;
      }, 'Updated resume path');
      showToast('Resume path saved to draft.');
    });

    document.getElementById('resume-reset-btn')?.addEventListener('click', () => {
      applyDraftMutation((d) => {
        d.resume = {
          fileName: 'Vishnuraj_A_Resume.pdf',
          fileUrl: './assets/resume/Vishnuraj_A_Resume.pdf',
          uploadedAt: new Date().toISOString(),
        };
        return d;
      }, 'Reset resume PDF');
      showToast('Resume reset to default file.');
    });

    // Messages events
    document.querySelectorAll('[data-msg-read]').forEach((btn) =>
      btn.addEventListener('click', () => {
        Store.toggleMessageRead(btn.getAttribute('data-msg-read'));
        renderSidebar();
        renderActivePanel();
      })
    );

    document.querySelectorAll('[data-msg-del]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-msg-del');
        askConfirm({
          title: 'Delete Message',
          message: 'Delete this contact message from LocalStorage?',
          onConfirm: () => {
            Store.deleteMessage(id);
            renderSidebar();
            renderActivePanel();
            showToast('Message deleted.');
          },
        });
      })
    );

    // Settings events
    const settingsForm = document.getElementById('settings-form');
    if (settingsForm) {
      document.getElementById('set-logo-file')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await Store.readFileAsDataUrl(file, {
            allowedTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'],
            maxBytes: 1024 * 1024,
          });
          applyDraftMutation((d) => {
            d.settings.logoUrl = dataUrl;
            return d;
          }, 'Updated logo');
          showToast('Logo uploaded to draft.');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      document.getElementById('set-fav-file')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await Store.readFileAsDataUrl(file, {
            allowedTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/x-icon'],
            maxBytes: 512 * 1024,
          });
          applyDraftMutation((d) => {
            d.settings.faviconUrl = dataUrl;
            return d;
          }, 'Updated favicon');
          showToast('Favicon uploaded to draft.');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      document.getElementById('clear-logo-btn')?.addEventListener('click', () => {
        applyDraftMutation((d) => {
          d.settings.logoUrl = '';
          return d;
        }, 'Removed logo');
      });

      document.getElementById('clear-fav-btn')?.addEventListener('click', () => {
        applyDraftMutation((d) => {
          d.settings.faviconUrl = '';
          return d;
        }, 'Removed favicon');
      });

      settingsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(settingsForm);
        const visibleSections = {};
        settingsForm.querySelectorAll('.sec-vis-toggle').forEach((chk) => {
          visibleSections[chk.getAttribute('data-sec')] = chk.checked;
        });

        applyDraftMutation((d) => {
          d.settings = {
            ...d.settings,
            siteTitle: String(fd.get('siteTitle') || '').trim(),
            footerText: String(fd.get('footerText') || '').trim(),
            accentColor: String(fd.get('accentColor') || '#3b82f6'),
            accentSecondary: String(fd.get('accentSecondary') || '#8b5cf6'),
            portfolioPublished: document.getElementById('set-pub').checked,
            socialLinks: {
              github: String(fd.get('github') || '').trim(),
              linkedin: String(fd.get('linkedin') || '').trim(),
              twitter: String(fd.get('twitter') || '').trim(),
              email: String(fd.get('email') || '').trim(),
            },
            visibleSections,
          };
          return d;
        }, 'Updated website settings');

        showToast('Website settings saved to draft.');
      });
    }

    document.getElementById('passcode-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        Store.changeAdminPasscode(
          String(fd.get('currentPasscode') || ''),
          String(fd.get('newPasscode') || '')
        );
        e.target.reset();
        showToast('Admin passcode updated.');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('reset-storage-btn')?.addEventListener('click', () => {
      askConfirm({
        title: 'Reset LocalStorage',
        message: 'Clear all local draft and published overrides and reload from data/portfolio-data.json?',
        confirmLabel: 'Reset Now',
        onConfirm: () => {
          const fresh = Store.resetAllLocalOverrides(baseData);
          undoManager.reset(fresh);
          updateTopbarState();
          renderActivePanel();
          showToast('LocalStorage reset to repository portfolio-data.json.');
        },
      });
    });
  };

  // ==================== TOPBAR WORKFLOW ACTIONS ====================

  const handleExportJson = () => {
    const jsonText = Store.exportPublishedJson(baseData);
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'portfolio-data.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Exported published portfolio-data.json! Replace data/portfolio-data.json in GitHub.');
  };

  const handleImportJsonFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = Store.importPortfolioJson(String(reader.result), { publishImmediately: true });
        undoManager.commit(imported, 'Imported portfolio-data.json');
        updateTopbarState();
        renderActivePanel();
        showToast('Imported portfolio-data.json and updated dashboard & portfolio!');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
    reader.readAsText(file);
  };

  const openVersionHistoryModal = () => {
    const history = Store.getVersionHistory();
    const body = document.getElementById('history-modal-body');
    if (history.length === 0) {
      body.innerHTML = `<p class="text-secondary mb-0">No saved version snapshots yet. Save a draft or publish changes to create one.</p>`;
    } else {
      body.innerHTML = `
        <div class="d-grid gap-2">
          ${history
            .map(
              (h) => `
              <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 p-3 rounded-3 bg-white bg-opacity-5">
                <div>
                  <div class="d-flex align-items-center gap-2">
                    <span class="badge ${
                      h.type === 'publish'
                        ? 'bg-success'
                        : h.type === 'import'
                          ? 'bg-info'
                          : 'bg-secondary'
                    }">${escapeHtml(h.type)}</span>
                    <strong class="text-white small">${escapeHtml(h.label)}</strong>
                  </div>
                  <div class="small text-secondary font-mono-code mt-1">${escapeHtml(
                    new Date(h.timestamp).toLocaleString()
                  )}</div>
                </div>
                <button type="button" data-restore-ver="${escapeHtml(h.id)}" class="btn btn-glass btn-sm">
                  Restore to Draft
                </button>
              </div>`
            )
            .join('')}
        </div>
      `;
      body.querySelectorAll('[data-restore-ver]').forEach((btn) =>
        btn.addEventListener('click', () => {
          try {
            const restored = Store.restoreVersion(btn.getAttribute('data-restore-ver'));
            undoManager.commit(restored, 'Restored from version history');
            updateTopbarState();
            renderActivePanel();
            historyModalInst.hide();
            showToast('Version restored into working draft.');
          } catch (err) {
            showToast(err.message, 'error');
          }
        })
      );
    }
    historyModalInst.show();
  };

  const bindTopbarActions = () => {
    document.getElementById('open-sidebar-btn').addEventListener('click', openMobileSidebar);
    document.getElementById('close-sidebar-btn').addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebar-backdrop').addEventListener('click', closeMobileSidebar);

    document.getElementById('undo-btn').addEventListener('click', () => {
      const res = undoManager.undo();
      if (!res) return;
      Store.saveDraft(res.state, `Undo: ${res.label}`, { recordHistory: false });
      updateTopbarState();
      renderActivePanel();
      showToast(`Undid: ${res.label}`, 'info');
    });

    document.getElementById('redo-btn').addEventListener('click', () => {
      const res = undoManager.redo();
      if (!res) return;
      Store.saveDraft(res.state, `Redo: ${res.label}`, { recordHistory: false });
      updateTopbarState();
      renderActivePanel();
      showToast(`Redid: ${res.label}`, 'info');
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
          e.preventDefault();
          document.getElementById('undo-btn').click();
        } else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) {
          e.preventDefault();
          document.getElementById('redo-btn').click();
        }
      }
    });

    document.getElementById('save-draft-btn').addEventListener('click', () => {
      Store.saveDraft(getDraft(), 'Manual draft snapshot', { recordHistory: true });
      updateTopbarState();
      showToast('Draft snapshot saved to LocalStorage & Version History.');
    });

    document.getElementById('discard-draft-btn').addEventListener('click', () => {
      askConfirm({
        title: 'Discard Draft Changes',
        message: 'Revert all unsaved draft changes back to the currently published portfolio?',
        confirmLabel: 'Discard Draft',
        btnClass: 'btn-warning',
        onConfirm: () => {
          const reverted = Store.discardDraft(baseData);
          undoManager.commit(reverted, 'Discarded draft changes');
          updateTopbarState();
          renderActivePanel();
          showToast('Draft reverted to published version.', 'info');
        },
      });
    });

    document.getElementById('live-preview-btn').addEventListener('click', () => {
      Store.saveDraft(getDraft(), 'Live preview', { recordHistory: false });
      window.open('./index.html?preview=true', '_blank');
    });

    document.getElementById('publish-btn').addEventListener('click', () => {
      const published = Store.publishDraft(getDraft(), 'Published from Admin Dashboard');
      undoManager.reset(published);
      updateTopbarState();
      renderActivePanel();
      showToast('Changes published to your live local portfolio!');
    });

    document.getElementById('history-btn').addEventListener('click', openVersionHistoryModal);
    document.getElementById('export-json-btn').addEventListener('click', handleExportJson);
    document.getElementById('import-json-btn').addEventListener('click', () =>
      document.getElementById('import-json-input').click()
    );
    document.getElementById('import-json-input').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      handleImportJsonFile(file);
      e.target.value = '';
    });

    document.getElementById('logout-btn').addEventListener('click', () => {
      Store.logoutAdmin();
      window.location.reload();
    });
  };

  // ==================== BOOTSTRAP ====================

  const startDashboard = async () => {
    document.getElementById('admin-login-view').classList.add('d-none');
    document.getElementById('admin-login-view').classList.remove('d-flex');
    document.getElementById('admin-app-view').classList.remove('d-none');

    try {
      baseData = await Store.fetchBaseData('./data/portfolio-data.json');
      const initialDraft = Store.getDraftData(baseData);
      undoManager = Store.createUndoRedoManager(initialDraft);
      renderSidebar();
      updateTopbarState();
      renderActivePanel();
    } catch (err) {
      document.getElementById('admin-main-content').innerHTML = `
        <div class="glass-card p-4 text-center">
          <h5 class="text-danger mb-2">Failed to load data/portfolio-data.json</h5>
          <p class="text-secondary small mb-0">${escapeHtml(err.message)}</p>
        </div>
      `;
    }
  };

  const init = () => {
    crudModalInst = new bootstrap.Modal(document.getElementById('crudModal'));
    confirmModalInst = new bootstrap.Modal(document.getElementById('confirmModal'));
    historyModalInst = new bootstrap.Modal(document.getElementById('historyModal'));
    githubModalInst = new bootstrap.Modal(document.getElementById('githubGuideModal'));

    document.getElementById('confirm-modal-ok').addEventListener('click', () => {
      confirmModalInst.hide();
      if (confirmCallback) {
        const fn = confirmCallback;
        confirmCallback = null;
        fn();
      }
    });

    bindTopbarActions();

    if (Store.isAdminLoggedIn()) {
      startDashboard();
      return;
    }

    const loginView = document.getElementById('admin-login-view');
    loginView.classList.remove('d-none');
    loginView.classList.add('d-flex');

    document.getElementById('toggle-passcode-btn').addEventListener('click', () => {
      const input = document.getElementById('login-passcode');
      const icon = document.querySelector('#toggle-passcode-btn i');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      icon.className = `bi ${show ? 'bi-eye-slash' : 'bi-eye'}`;
    });

    document.getElementById('admin-login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const user = document.getElementById('login-username').value;
      const pass = document.getElementById('login-passcode').value;
      const errBox = document.getElementById('login-error');

      if (!Store.verifyAdminLogin(user, pass)) {
        errBox.textContent = 'Invalid username or passcode.';
        errBox.classList.remove('d-none');
        return;
      }
      errBox.classList.add('d-none');
      showToast('Signed in to Admin CMS.');
      startDashboard();
    });
  };

  document.addEventListener('DOMContentLoaded', init);
})();
