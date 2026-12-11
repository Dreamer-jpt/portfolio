(function () {
  const { escapeHtml, safeUrl } = window.PortfolioStore;

  const params = new URLSearchParams(window.location.search);
  const isPreview = params.get('preview') === 'true';

  let currentData = null;
  let projectFilter = 'all';

  const showToast = (message, type = 'success') => {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const isError = type === 'error';
    const icon = isError ? 'bi-exclamation-triangle-fill text-danger' : 'bi-check-circle-fill text-success';
    const toastEl = document.createElement('div');
    toastEl.className = 'toast show align-items-center border-0 mb-2';
    toastEl.style.cssText = `background: rgba(15, 23, 42, 0.96); backdrop-filter: blur(14px); border: 1px solid ${
      isError ? 'rgba(239,68,68,0.4)' : 'rgba(34,197,94,0.4)'
    }; border-radius: 12px; color: #f8fafc; box-shadow: 0 12px 30px rgba(0,0,0,0.45);`;
    toastEl.innerHTML = `
      <div class="d-flex align-items-center px-3 py-2">
        <i class="bi ${icon} me-2 fs-5"></i>
        <div class="toast-body p-1 flex-grow-1 small">${escapeHtml(message)}</div>
        <button type="button" class="btn-close btn-close-white ms-2" aria-label="Close"></button>
      </div>
    `;
    toastEl.querySelector('.btn-close').addEventListener('click', () => toastEl.remove());
    container.appendChild(toastEl);
    setTimeout(() => toastEl.remove(), 4000);
  };

  const applySettingsTheme = (settings) => {
    if (!settings) return;
    const root = document.documentElement;
    if (settings.accentColor) root.style.setProperty('--accent-primary', settings.accentColor);
    if (settings.accentSecondary) root.style.setProperty('--accent-secondary', settings.accentSecondary);
    if (settings.siteTitle) document.title = settings.siteTitle;

    const fav = safeUrl(settings.faviconUrl);
    if (fav) {
      let link = document.querySelector("link[rel~='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = fav;
    }
  };

  const getSkillIcon = (name) => {
    const lower = String(name || '').toLowerCase();
    if (lower.includes('python')) return 'bi-filetype-py';
    if (lower.includes('java')) return 'bi-filetype-java';
    if (lower.includes('sql')) return 'bi-database';
    if (lower === 'c' || lower.includes('c++') || lower.includes('c#')) return 'bi-code-square';
    if (lower.includes('react') || lower.includes('web') || lower.includes('html')) return 'bi-globe2';
    return 'bi-cpu';
  };

  const openResumeModal = () => {
    const resume = currentData?.resume;
    if (!resume?.fileUrl) return;
    const url = safeUrl(resume.fileUrl) || resume.fileUrl;
    document.getElementById('resume-modal-title').textContent = resume.fileName || 'Resume.pdf';
    const dl = document.getElementById('resume-modal-download');
    dl.href = url;
    dl.setAttribute('download', resume.fileName || 'Vishnuraj_A_Resume.pdf');
    document.getElementById('resume-modal-frame').src = url;
    const modal = new bootstrap.Modal(document.getElementById('resumePreviewModal'));
    modal.show();
  };

  const openCertModal = (cert) => {
    document.getElementById('cert-modal-title').textContent = cert.name || 'Certificate';
    const body = document.getElementById('cert-modal-body');
    const url = safeUrl(cert.fileUrl);
    if (!url) return;
    if (cert.fileMimeType === 'application/pdf' || url.startsWith('data:application/pdf') || url.endsWith('.pdf')) {
      body.innerHTML = `<iframe src="${escapeHtml(url)}" title="${escapeHtml(
        cert.name
      )}" style="width: 100%; height: 70vh; border: none; border-radius: 8px; background: #fff;"></iframe>`;
    } else {
      body.innerHTML = `<img src="${escapeHtml(url)}" alt="${escapeHtml(
        cert.name
      )}" class="img-fluid rounded-3" style="max-height: 70vh;" />`;
    }
    const modal = new bootstrap.Modal(document.getElementById('certPreviewModal'));
    modal.show();
  };

  const renderNavbar = (data) => {
    const { profile, settings, resume } = data;
    const visible = settings?.visibleSections || {};
    const displayName = profile?.name || 'Portfolio';
    const initials = displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((n) => n[0].toUpperCase())
      .join('');

    const brand = document.getElementById('nav-brand');
    const logoUrl = safeUrl(settings?.logoUrl);
    brand.innerHTML = logoUrl
      ? `<img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(displayName)}" style="height: 34px; width: 34px; object-fit: contain; border-radius: 8px;" /><span class="font-display">${escapeHtml(displayName)}</span>`
      : `<span class="d-inline-flex align-items-center justify-content-center rounded-3 fw-bold" style="width: 34px; height: 34px; background: var(--accent-gradient); font-size: 0.88rem;">${escapeHtml(
          initials || 'P'
        )}</span><span class="font-display">${escapeHtml(displayName)}</span>`;

    const navItems = [
      { key: 'about', label: 'About', href: '#about' },
      { key: 'education', label: 'Education', href: '#education' },
      { key: 'skills', label: 'Skills', href: '#skills' },
      { key: 'projects', label: 'Projects', href: '#projects' },
      { key: 'internships', label: 'Experience', href: '#internships' },
      { key: 'certifications', label: 'Certifications', href: '#certifications' },
      { key: 'contact', label: 'Contact', href: '#contact' },
    ];

    document.getElementById('nav-links').innerHTML = navItems
      .filter((item) => visible[item.key] !== false)
      .map(
        (item) =>
          `<li class="nav-item"><a class="nav-link nav-pill-link" href="${item.href}">${escapeHtml(
            item.label
          )}</a></li>`
      )
      .join('');

    const actions = document.getElementById('nav-actions');
    actions.innerHTML = `
      ${
        resume?.fileUrl
          ? `<button type="button" id="nav-resume-btn" class="btn btn-accent btn-sm px-3 py-2 d-inline-flex align-items-center gap-2"><i class="bi bi-file-earmark-pdf"></i><span>Resume</span></button>`
          : ''
      }
      <a href="./admin.html" class="btn btn-glass btn-sm px-3 py-2 d-inline-flex align-items-center gap-1" title="Admin Portal">
        <i class="bi bi-shield-lock"></i>
        <span class="d-lg-none d-xl-inline">Admin</span>
      </a>
    `;

    const resumeBtn = document.getElementById('nav-resume-btn');
    if (resumeBtn) resumeBtn.addEventListener('click', openResumeModal);
  };

  const renderHero = (data) => {
    const { profile, settings, resume } = data;
    if (!profile || (!profile.isPublished && !isPreview)) return '';
    const github = safeUrl(profile.githubUrl || settings?.socialLinks?.github);
    const linkedin = safeUrl(profile.linkedinUrl || settings?.socialLinks?.linkedin);
    const email = profile.email || settings?.socialLinks?.email;
    const photoUrl = safeUrl(profile.photoUrl);
    const resumeUrl = safeUrl(resume?.fileUrl);

    return `
      <section id="hero" class="section-block pt-4 pb-5">
        <div class="container py-lg-4">
          <div class="row align-items-center g-5">
            <div class="col-lg-7 order-2 order-lg-1 fade-up">
              <div class="d-inline-flex align-items-center gap-2 section-kicker mb-3">
                <i class="bi bi-mortarboard-fill"></i>
                <span>${escapeHtml(profile.title)}</span>
              </div>
              <h1 class="display-3 fw-bold mb-3 lh-sm">
                Hi, I&apos;m <span class="gradient-text">${escapeHtml(profile.name)}</span>
              </h1>
              ${
                profile.college
                  ? `<p class="text-info-emphasis fw-medium mb-3 d-flex align-items-center gap-2">
                      <i class="bi bi-building text-primary"></i>
                      <span>${escapeHtml(profile.college)}${
                        profile.location ? ` • ${escapeHtml(profile.location)}` : ''
                      }</span>
                    </p>`
                  : ''
              }
              ${
                profile.introduction
                  ? `<p class="lead text-secondary mb-4" style="max-width: 620px; line-height: 1.7;">${escapeHtml(
                      profile.introduction
                    )}</p>`
                  : ''
              }
              <div class="d-flex flex-wrap gap-3 mb-4">
                <a href="#projects" class="btn btn-accent d-inline-flex align-items-center gap-2">
                  <i class="bi bi-grid-1x2-fill"></i><span>Explore Projects</span>
                </a>
                ${
                  resumeUrl
                    ? `<a href="${escapeHtml(resumeUrl)}" download="${escapeHtml(
                        resume.fileName || 'Vishnuraj_A_Resume.pdf'
                      )}" class="btn btn-glass d-inline-flex align-items-center gap-2">
                        <i class="bi bi-download"></i><span>Download Resume</span>
                      </a>
                      <button type="button" id="hero-preview-resume" class="btn btn-glass d-inline-flex align-items-center gap-2">
                        <i class="bi bi-eye"></i><span>Preview PDF</span>
                      </button>`
                    : ''
                }
                <a href="#contact" class="btn btn-glass d-inline-flex align-items-center gap-2">
                  <i class="bi bi-send"></i><span>Contact Me</span>
                </a>
              </div>
              <div class="d-flex flex-wrap align-items-center gap-3 pt-2">
                ${
                  github
                    ? `<a href="${escapeHtml(github)}" target="_blank" rel="noreferrer" class="tech-chip text-decoration-none py-2 px-3">
                        <i class="bi bi-github fs-6"></i><span>GitHub</span>
                      </a>`
                    : ''
                }
                ${
                  linkedin
                    ? `<a href="${escapeHtml(linkedin)}" target="_blank" rel="noreferrer" class="tech-chip text-decoration-none py-2 px-3">
                        <i class="bi bi-linkedin fs-6 text-primary"></i><span>LinkedIn</span>
                      </a>`
                    : ''
                }
                ${
                  email
                    ? `<a href="mailto:${escapeHtml(email)}" class="tech-chip text-decoration-none py-2 px-3">
                        <i class="bi bi-envelope-fill text-info"></i><span>${escapeHtml(email)}</span>
                      </a>`
                    : ''
                }
              </div>
            </div>

            <div class="col-lg-5 order-1 order-lg-2 text-center fade-up">
              <div class="hero-photo-shell">
                <div class="hero-photo-glow"></div>
                <div class="hero-photo-ring"></div>
                <div class="hero-photo-frame">
                  ${
                    photoUrl
                      ? `<img src="${escapeHtml(photoUrl)}" alt="${escapeHtml(profile.name)}" />`
                      : `<div class="w-100 h-100 d-flex align-items-center justify-content-center display-4 fw-bold gradient-text">${escapeHtml(
                          profile.name?.[0] || 'V'
                        )}</div>`
                  }
                </div>
                ${
                  profile.location
                    ? `<div class="floating-badge d-none d-sm-flex align-items-center gap-2" style="bottom: 14px; left: -12px;">
                        <i class="bi bi-geo-alt-fill text-primary"></i><span>${escapeHtml(profile.location)}</span>
                      </div>`
                    : ''
                }
                <div class="floating-badge d-none d-sm-flex align-items-center gap-2" style="top: 18px; right: -12px;">
                  <span class="rounded-circle d-inline-block" style="width: 8px; height: 8px; background: #22c55e; box-shadow: 0 0 8px #22c55e;"></span>
                  <span>CSBS Engineer</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  };

  const renderAbout = (data) => {
    const { about, profile } = data;
    if (!about || (!about.isPublished && !isPreview)) return '';
    return `
      <section id="about" class="section-block">
        <div class="container">
          <div class="mb-4">
            <span class="section-kicker mb-2"><i class="bi bi-person-badge"></i><span>About Me</span></span>
            <h2 class="display-6 fw-bold mt-2">Engineering Mindset &amp; Focus</h2>
          </div>
          <div class="row g-4">
            <div class="col-lg-8">
              <div class="glass-card glass-card-hover p-4 p-lg-5 h-100">
                ${
                  about.description
                    ? `<p class="text-light fs-5 mb-4" style="line-height: 1.75;">${escapeHtml(about.description)}</p>`
                    : ''
                }
                ${
                  about.careerObjective
                    ? `<div class="p-3 p-md-4 rounded-4 mb-4" style="background: rgba(255,255,255,0.03); border-left: 3px solid var(--accent-primary);">
                        <div class="small text-uppercase fw-semibold text-primary mb-1">Career Objective</div>
                        <p class="mb-0 text-secondary">${escapeHtml(about.careerObjective)}</p>
                      </div>`
                    : ''
                }
                ${
                  Array.isArray(about.interests) && about.interests.length
                    ? `<div>
                        <div class="small text-uppercase fw-semibold text-secondary mb-2">Areas of Interest</div>
                        <div class="d-flex flex-wrap gap-2">
                          ${about.interests
                            .map(
                              (interest) =>
                                `<span class="tech-chip py-2 px-3"><i class="bi bi-stars text-primary"></i><span>${escapeHtml(
                                  interest
                                )}</span></span>`
                            )
                            .join('')}
                        </div>
                      </div>`
                    : ''
                }
              </div>
            </div>
            <div class="col-lg-4">
              <div class="glass-card glass-card-hover p-4 h-100">
                <h5 class="fw-bold mb-3">Quick Overview</h5>
                <ul class="list-unstyled d-grid gap-3 mb-0">
                  ${
                    profile?.college
                      ? `<li class="d-flex align-items-start gap-3">
                          <i class="bi bi-building text-primary fs-5 mt-1"></i>
                          <div><div class="small text-muted">Institution</div><div class="text-light fw-medium">${escapeHtml(
                            profile.college
                          )}</div></div>
                        </li>`
                      : ''
                  }
                  ${
                    profile?.location
                      ? `<li class="d-flex align-items-start gap-3">
                          <i class="bi bi-geo-alt text-primary fs-5 mt-1"></i>
                          <div><div class="small text-muted">Location</div><div class="text-light fw-medium">${escapeHtml(
                            profile.location
                          )}</div></div>
                        </li>`
                      : ''
                  }
                  ${
                    profile?.email
                      ? `<li class="d-flex align-items-start gap-3">
                          <i class="bi bi-envelope text-primary fs-5 mt-1"></i>
                          <div><div class="small text-muted">Email</div><a href="mailto:${escapeHtml(
                            profile.email
                          )}" class="text-light text-decoration-none">${escapeHtml(profile.email)}</a></div>
                        </li>`
                      : ''
                  }
                  ${
                    profile?.phone
                      ? `<li class="d-flex align-items-start gap-3">
                          <i class="bi bi-telephone text-primary fs-5 mt-1"></i>
                          <div><div class="small text-muted">Phone</div><a href="tel:${escapeHtml(
                            profile.phone
                          )}" class="text-light text-decoration-none">${escapeHtml(profile.phone)}</a></div>
                        </li>`
                      : ''
                  }
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  };

  const renderEducation = (data) => {
    const items = (data.education || [])
      .filter((e) => e.isPublished !== false || isPreview)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    if (!items.length) return '';

    return `
      <section id="education" class="section-block">
        <div class="container">
          <div class="mb-4">
            <span class="section-kicker mb-2"><i class="bi bi-mortarboard"></i><span>Education</span></span>
            <h2 class="display-6 fw-bold mt-2">Academic Background</h2>
          </div>
          <div class="row g-4">
            ${items
              .map(
                (edu) => `
                <div class="col-md-6">
                  <div class="glass-card glass-card-hover p-4 h-100 d-flex flex-column justify-content-between">
                    <div>
                      <div class="d-flex justify-content-between align-items-start gap-2 mb-3">
                        <span class="badge rounded-pill bg-primary bg-opacity-25 text-info border border-primary border-opacity-25 px-3 py-2">${escapeHtml(
                          edu.degree
                        )}</span>
                        ${
                          edu.graduationYear
                            ? `<span class="font-mono-code small text-secondary"><i class="bi bi-calendar3 me-1"></i>${escapeHtml(
                                edu.graduationYear
                              )}</span>`
                            : ''
                        }
                      </div>
                      <h4 class="fw-bold text-white mb-2">${escapeHtml(edu.college)}</h4>
                      ${edu.department ? `<p class="text-secondary mb-2">${escapeHtml(edu.department)}</p>` : ''}
                    </div>
                    <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-3 mt-2 border-top border-secondary border-opacity-25">
                      ${
                        edu.location
                          ? `<span class="small text-secondary"><i class="bi bi-geo-alt me-1 text-primary"></i>${escapeHtml(
                              edu.location
                            )}</span>`
                          : '<span></span>'
                      }
                      ${
                        edu.cgpa && String(edu.cgpa).trim() !== ''
                          ? `<span class="badge bg-success bg-opacity-20 text-success border border-success border-opacity-25 px-3 py-2">${escapeHtml(
                              edu.scoreLabel || 'CGPA'
                            )}: ${escapeHtml(edu.cgpa)}</span>`
                          : ''
                      }
                    </div>
                  </div>
                </div>`
              )
              .join('')}
          </div>
        </div>
      </section>
    `;
  };

  const renderSkills = (data) => {
    const items = (data.skills || [])
      .filter((s) => s.isPublished !== false || isPreview)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    if (!items.length) return '';

    const grouped = items.reduce((acc, s) => {
      const cat = s.category || 'General';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(s);
      return acc;
    }, {});

    return `
      <section id="skills" class="section-block">
        <div class="container">
          <div class="mb-4">
            <span class="section-kicker mb-2"><i class="bi bi-terminal"></i><span>Technical Skills</span></span>
            <h2 class="display-6 fw-bold mt-2">Core Technologies &amp; Languages</h2>
          </div>
          <div class="row g-4">
            ${Object.entries(grouped)
              .map(
                ([category, list]) => `
                <div class="col-12">
                  <div class="glass-card p-4">
                    <h5 class="fw-bold text-white mb-3 d-flex align-items-center gap-2">
                      <i class="bi bi-layers text-primary"></i><span>${escapeHtml(category)}</span>
                    </h5>
                    <div class="row g-3">
                      ${list
                        .map((skill) => {
                          const hasProf = skill.proficiency !== null && skill.proficiency !== undefined && skill.proficiency !== '';
                          return `
                            <div class="col-6 col-md-4 col-lg-3">
                              <div class="glass-card-hover p-3 rounded-4 h-100" style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08);">
                                <div class="d-flex align-items-center gap-3">
                                  <div class="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0" style="width: 42px; height: 42px; background: color-mix(in srgb, var(--accent-primary) 16%, transparent); color: var(--accent-primary);">
                                    <i class="bi ${getSkillIcon(skill.name)} fs-5"></i>
                                  </div>
                                  <div class="min-w-0 flex-grow-1">
                                    <div class="fw-semibold text-white text-truncate">${escapeHtml(skill.name)}</div>
                                    ${
                                      hasProf
                                        ? `<div class="small text-secondary font-mono-code">${escapeHtml(
                                            skill.proficiency
                                          )}%</div>`
                                        : ''
                                    }
                                  </div>
                                </div>
                                ${
                                  hasProf
                                    ? `<div class="progress mt-3" style="height: 5px; background: rgba(255,255,255,0.08);">
                                        <div class="progress-bar" style="width: ${Number(
                                          skill.proficiency
                                        )}%; background: var(--accent-gradient);"></div>
                                      </div>`
                                    : ''
                                }
                              </div>
                            </div>`;
                        })
                        .join('')}
                    </div>
                  </div>
                </div>`
              )
              .join('')}
          </div>
        </div>
      </section>
    `;
  };

  const renderProjects = (data) => {
    const allItems = (data.projects || [])
      .filter((p) => p.isPublished !== false || isPreview)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    if (!allItems.length) return '';

    const hasFeatured = allItems.some((p) => p.featured);
    const items = projectFilter === 'featured' ? allItems.filter((p) => p.featured) : allItems;

    return `
      <section id="projects" class="section-block">
        <div class="container">
          <div class="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
            <div>
              <span class="section-kicker mb-2"><i class="bi bi-rocket-takeoff"></i><span>Projects</span></span>
              <h2 class="display-6 fw-bold mt-2 mb-0">Featured Engineering Work</h2>
            </div>
            ${
              hasFeatured
                ? `<div class="btn-group" role="group">
                    <button type="button" data-proj-filter="all" class="btn btn-sm ${
                      projectFilter === 'all' ? 'btn-accent' : 'btn-glass'
                    }">All (${allItems.length})</button>
                    <button type="button" data-proj-filter="featured" class="btn btn-sm ${
                      projectFilter === 'featured' ? 'btn-accent' : 'btn-glass'
                    }">Featured</button>
                  </div>`
                : ''
            }
          </div>
          <div class="row g-4">
            ${items
              .map((project) => {
                const thumb = safeUrl(project.thumbnailUrl);
                const gh = safeUrl(project.githubUrl);
                const live = safeUrl(project.liveDemoUrl);
                return `
                  <div class="col-lg-6">
                    <div class="glass-card glass-card-hover p-4 h-100 d-flex flex-column">
                      <div class="mb-3 position-relative">
                        ${
                          thumb
                            ? `<img src="${escapeHtml(thumb)}" alt="${escapeHtml(
                                project.title
                              )}" class="w-100 rounded-3" style="height: 210px; object-fit: cover;" />`
                            : `<div class="project-banner-fallback px-4 text-center">
                                <i class="bi bi-code-slash display-5 text-primary mb-2"></i>
                                <div class="font-mono-code small text-secondary">${escapeHtml(
                                  project.projectType || 'Academic Project'
                                )}</div>
                              </div>`
                        }
                        ${
                          project.featured
                            ? `<span class="badge position-absolute top-0 end-0 m-2 px-3 py-2 rounded-pill" style="background: var(--accent-gradient);">
                                <i class="bi bi-star-fill me-1"></i>Featured
                              </span>`
                            : ''
                        }
                      </div>
                      <div class="small text-primary fw-semibold text-uppercase mb-2">${escapeHtml(
                        project.projectType || 'Project'
                      )}</div>
                      <h4 class="fw-bold text-white mb-2">${escapeHtml(project.title)}</h4>
                      <p class="text-secondary flex-grow-1" style="line-height: 1.65;">${escapeHtml(
                        project.description
                      )}</p>
                      ${
                        Array.isArray(project.technologies) && project.technologies.length
                          ? `<div class="d-flex flex-wrap gap-2 mb-3">
                              ${project.technologies
                                .map((t) => `<span class="tech-chip">${escapeHtml(t)}</span>`)
                                .join('')}
                            </div>`
                          : ''
                      }
                      ${
                        gh || live
                          ? `<div class="d-flex flex-wrap gap-2 pt-3 border-top border-secondary border-opacity-25">
                              ${
                                gh
                                  ? `<a href="${escapeHtml(
                                      gh
                                    )}" target="_blank" rel="noreferrer" class="btn btn-glass btn-sm d-inline-flex align-items-center gap-2">
                                      <i class="bi bi-github"></i><span>Source Code</span>
                                    </a>`
                                  : ''
                              }
                              ${
                                live
                                  ? `<a href="${escapeHtml(
                                      live
                                    )}" target="_blank" rel="noreferrer" class="btn btn-accent btn-sm d-inline-flex align-items-center gap-2">
                                      <i class="bi bi-box-arrow-up-right"></i><span>Live Demo</span>
                                    </a>`
                                  : ''
                              }
                            </div>`
                          : ''
                      }
                    </div>
                  </div>`;
              })
              .join('')}
          </div>
        </div>
      </section>
    `;
  };

  const renderInternships = (data) => {
    const items = (data.internships || [])
      .filter((i) => i.isPublished !== false || isPreview)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    if (!items.length) return '';

    return `
      <section id="internships" class="section-block">
        <div class="container">
          <div class="mb-4">
            <span class="section-kicker mb-2"><i class="bi bi-briefcase"></i><span>Experience</span></span>
            <h2 class="display-6 fw-bold mt-2">Internship Experience</h2>
          </div>
          <div class="timeline-wrapper d-grid gap-4">
            ${items
              .map(
                (item) => `
                <div class="position-relative">
                  <span class="timeline-dot"></span>
                  <div class="glass-card glass-card-hover p-4">
                    <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                      <div>
                        <h4 class="fw-bold text-white mb-1">${escapeHtml(item.companyName)}</h4>
                        <div class="text-primary fw-semibold">${escapeHtml(item.role)}</div>
                      </div>
                      <div class="text-md-end">
                        <span class="badge rounded-pill bg-primary bg-opacity-20 text-info border border-primary border-opacity-25 px-3 py-2 font-mono-code">${escapeHtml(
                          item.duration
                        )}</span>
                        ${
                          item.location
                            ? `<div class="small text-secondary mt-1"><i class="bi bi-geo-alt me-1"></i>${escapeHtml(
                                item.location
                              )}</div>`
                            : ''
                        }
                      </div>
                    </div>
                    <p class="text-secondary mt-3 mb-3" style="line-height: 1.7;">${escapeHtml(
                      item.responsibilities
                    )}</p>
                    ${
                      Array.isArray(item.technologies) && item.technologies.length
                        ? `<div class="d-flex flex-wrap gap-2">
                            ${item.technologies.map((t) => `<span class="tech-chip">${escapeHtml(t)}</span>`).join('')}
                          </div>`
                        : ''
                    }
                  </div>
                </div>`
              )
              .join('')}
          </div>
        </div>
      </section>
    `;
  };

  const renderCertifications = (data) => {
    const items = (data.certifications || [])
      .filter((c) => c.isPublished !== false || isPreview)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    if (!items.length) return '';

    return `
      <section id="certifications" class="section-block">
        <div class="container">
          <div class="mb-4">
            <span class="section-kicker mb-2"><i class="bi bi-patch-check"></i><span>Certifications</span></span>
            <h2 class="display-6 fw-bold mt-2">Verified Credentials</h2>
          </div>
          <div class="row g-4">
            ${items
              .map((cert) => {
                const credUrl = safeUrl(cert.credentialUrl);
                const fileUrl = safeUrl(cert.fileUrl);
                return `
                  <div class="col-md-6 col-lg-4">
                    <div class="glass-card glass-card-hover p-4 h-100 d-flex flex-column justify-content-between">
                      <div>
                        <div class="d-flex align-items-center justify-content-between mb-3">
                          <div class="rounded-3 d-flex align-items-center justify-content-center" style="width: 46px; height: 46px; background: color-mix(in srgb, var(--accent-secondary) 18%, transparent); color: var(--accent-secondary);">
                            <i class="bi bi-award-fill fs-4"></i>
                          </div>
                          ${
                            cert.issueDate
                              ? `<span class="small font-mono-code text-secondary">${escapeHtml(cert.issueDate)}</span>`
                              : ''
                          }
                        </div>
                        <h5 class="fw-bold text-white mb-2">${escapeHtml(cert.name)}</h5>
                        <p class="text-secondary mb-3">${escapeHtml(cert.issuingOrganization)}</p>
                      </div>
                      ${
                        credUrl || fileUrl
                          ? `<div class="d-flex flex-wrap gap-2 pt-3 border-top border-secondary border-opacity-25">
                              ${
                                credUrl
                                  ? `<a href="${escapeHtml(
                                      credUrl
                                    )}" target="_blank" rel="noreferrer" class="btn btn-glass btn-sm d-inline-flex align-items-center gap-1">
                                      <i class="bi bi-box-arrow-up-right"></i><span>Verify</span>
                                    </a>`
                                  : ''
                              }
                              ${
                                fileUrl
                                  ? `<button type="button" data-cert-id="${escapeHtml(
                                      cert.id
                                    )}" class="btn btn-accent btn-sm d-inline-flex align-items-center gap-1 cert-view-btn">
                                      <i class="bi bi-eye"></i><span>View Certificate</span>
                                    </button>`
                                  : ''
                              }
                            </div>`
                          : ''
                      }
                    </div>
                  </div>`;
              })
              .join('')}
          </div>
        </div>
      </section>
    `;
  };

  const renderContact = (data) => {
    const { profile, settings } = data;
    const github = safeUrl(profile?.githubUrl || settings?.socialLinks?.github);
    const linkedin = safeUrl(profile?.linkedinUrl || settings?.socialLinks?.linkedin);
    const email = profile?.email || settings?.socialLinks?.email;

    return `
      <section id="contact" class="section-block pb-5">
        <div class="container">
          <div class="mb-4">
            <span class="section-kicker mb-2"><i class="bi bi-chat-dots"></i><span>Contact</span></span>
            <h2 class="display-6 fw-bold mt-2">Get In Touch</h2>
          </div>
          <div class="row g-4">
            <div class="col-lg-5">
              <div class="glass-card p-4 h-100 d-flex flex-column justify-content-between">
                <div>
                  <h4 class="fw-bold text-white mb-3">Let&apos;s Connect</h4>
                  <p class="text-secondary mb-4">
                    Open to software engineering internships, AI/ML collaborations, and full-stack development opportunities.
                  </p>
                  <div class="d-grid gap-3">
                    ${
                      email
                        ? `<a href="mailto:${escapeHtml(
                            email
                          )}" class="d-flex align-items-center gap-3 text-decoration-none text-light p-3 rounded-3" style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07);">
                            <i class="bi bi-envelope-fill fs-5 text-primary"></i>
                            <div><div class="small text-muted">Email</div><div>${escapeHtml(email)}</div></div>
                          </a>`
                        : ''
                    }
                    ${
                      profile?.phone
                        ? `<a href="tel:${escapeHtml(
                            profile.phone
                          )}" class="d-flex align-items-center gap-3 text-decoration-none text-light p-3 rounded-3" style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07);">
                            <i class="bi bi-telephone-fill fs-5 text-primary"></i>
                            <div><div class="small text-muted">Phone</div><div>${escapeHtml(profile.phone)}</div></div>
                          </a>`
                        : ''
                    }
                    ${
                      profile?.location
                        ? `<div class="d-flex align-items-center gap-3 text-light p-3 rounded-3" style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07);">
                            <i class="bi bi-geo-alt-fill fs-5 text-primary"></i>
                            <div><div class="small text-muted">Location</div><div>${escapeHtml(profile.location)}</div></div>
                          </div>`
                        : ''
                    }
                  </div>
                </div>
                <div class="d-flex gap-2 mt-4 pt-3 border-top border-secondary border-opacity-25">
                  ${
                    github
                      ? `<a href="${escapeHtml(
                          github
                        )}" target="_blank" rel="noreferrer" class="btn btn-glass btn-sm"><i class="bi bi-github me-1"></i> GitHub</a>`
                      : ''
                  }
                  ${
                    linkedin
                      ? `<a href="${escapeHtml(
                          linkedin
                        )}" target="_blank" rel="noreferrer" class="btn btn-glass btn-sm"><i class="bi bi-linkedin me-1 text-primary"></i> LinkedIn</a>`
                      : ''
                  }
                </div>
              </div>
            </div>
            <div class="col-lg-7">
              <form id="public-contact-form" class="glass-card p-4 p-lg-5" novalidate>
                <div class="row g-3">
                  <div class="col-md-6">
                    <label class="form-label small text-secondary">Your Name *</label>
                    <input type="text" name="senderName" class="form-control form-control-dark" placeholder="Recruiter or Visitor Name" required />
                  </div>
                  <div class="col-md-6">
                    <label class="form-label small text-secondary">Email Address *</label>
                    <input type="email" name="email" class="form-control form-control-dark" placeholder="you@company.com" required />
                  </div>
                  <div class="col-12">
                    <label class="form-label small text-secondary">Subject</label>
                    <input type="text" name="subject" class="form-control form-control-dark" placeholder="Internship / Collaboration / Role Inquiry" />
                  </div>
                  <div class="col-12">
                    <label class="form-label small text-secondary">Message *</label>
                    <textarea name="message" rows="5" class="form-control form-control-dark" placeholder="Write your message here..." required></textarea>
                  </div>
                  <div class="col-12 pt-2 d-flex flex-wrap gap-2 align-items-center">
                    <button type="submit" class="btn btn-accent px-4 d-inline-flex align-items-center gap-2">
                      <i class="bi bi-send-fill"></i><span>Send Message</span>
                    </button>
                    ${
                      email
                        ? `<a href="mailto:${escapeHtml(email)}" class="btn btn-glass btn-sm">Open Email Client</a>`
                        : ''
                    }
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
    `;
  };

  const renderFooter = (data) => {
    const { profile, settings } = data;
    const github = safeUrl(profile?.githubUrl || settings?.socialLinks?.github);
    const linkedin = safeUrl(profile?.linkedinUrl || settings?.socialLinks?.linkedin);
    const email = profile?.email || settings?.socialLinks?.email;

    document.getElementById('portfolio-footer').innerHTML = `
      <div class="container d-flex flex-column flex-md-row align-items-center justify-content-between gap-3">
        <div class="text-secondary small">
          ${escapeHtml(settings?.footerText || `${profile?.name || 'Portfolio'} • Static Portfolio`)}
        </div>
        <div class="d-flex align-items-center gap-3">
          ${
            github
              ? `<a href="${escapeHtml(github)}" target="_blank" rel="noreferrer" class="text-secondary fs-5" aria-label="GitHub"><i class="bi bi-github"></i></a>`
              : ''
          }
          ${
            linkedin
              ? `<a href="${escapeHtml(linkedin)}" target="_blank" rel="noreferrer" class="text-secondary fs-5" aria-label="LinkedIn"><i class="bi bi-linkedin"></i></a>`
              : ''
          }
          ${
            email
              ? `<a href="mailto:${escapeHtml(email)}" class="text-secondary fs-5" aria-label="Email"><i class="bi bi-envelope"></i></a>`
              : ''
          }
          <a href="./admin.html" class="small text-muted text-decoration-none ms-2">Admin Portal</a>
        </div>
      </div>
    `;
  };

  const bindDynamicEvents = (data) => {
    const heroPreviewBtn = document.getElementById('hero-preview-resume');
    if (heroPreviewBtn) heroPreviewBtn.addEventListener('click', openResumeModal);

    document.querySelectorAll('[data-proj-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        projectFilter = btn.getAttribute('data-proj-filter');
        renderAll(data);
      });
    });

    document.querySelectorAll('.cert-view-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-cert-id');
        const cert = (data.certifications || []).find((c) => c.id === id);
        if (cert) openCertModal(cert);
      });
    });

    const contactForm = document.getElementById('public-contact-form');
    if (contactForm) {
      contactForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(contactForm);
        const senderName = String(fd.get('senderName') || '').trim();
        const email = String(fd.get('email') || '').trim();
        const subject = String(fd.get('subject') || '').trim();
        const message = String(fd.get('message') || '').trim();

        if (!senderName || !email || !email.includes('@') || message.length < 5) {
          showToast('Please enter your name, a valid email, and a message (min 5 characters).', 'error');
          return;
        }

        window.PortfolioStore.addMessage({ senderName, email, subject, message });
        contactForm.reset();
        showToast('Message saved to Admin Inbox! You can also email directly anytime.');
      });
    }
  };

  const renderAll = (data) => {
    currentData = data;
    applySettingsTheme(data.settings);
    renderNavbar(data);

    const main = document.getElementById('portfolio-main');
    const visible = data.settings?.visibleSections || {};

    if (data.settings?.portfolioPublished === false && !isPreview) {
      main.innerHTML = `
        <div class="min-vh-100 d-flex align-items-center justify-content-center p-4">
          <div class="glass-card p-5 text-center" style="max-width: 500px;">
            <i class="bi bi-tools display-4 text-primary mb-3"></i>
            <h3 class="fw-bold mb-2">Portfolio Currently Updating</h3>
            <p class="text-secondary mb-4">New updates are being prepared. Please check back shortly.</p>
            <a href="./admin.html" class="btn btn-glass btn-sm">Admin Portal</a>
          </div>
        </div>
      `;
      renderFooter(data);
      return;
    }

    main.innerHTML = `
      ${visible.hero !== false ? renderHero(data) : ''}
      ${visible.about !== false ? renderAbout(data) : ''}
      ${visible.education !== false ? renderEducation(data) : ''}
      ${visible.skills !== false ? renderSkills(data) : ''}
      ${visible.projects !== false ? renderProjects(data) : ''}
      ${visible.internships !== false ? renderInternships(data) : ''}
      ${visible.certifications !== false ? renderCertifications(data) : ''}
      ${visible.contact !== false ? renderContact(data) : ''}
    `;

    renderFooter(data);
    bindDynamicEvents(data);
  };

  const init = async () => {
    if (isPreview) {
      const banner = document.getElementById('preview-banner');
      banner.classList.remove('d-none');
      document.getElementById('preview-publish-btn').addEventListener('click', () => {
        if (!currentData) return;
        window.PortfolioStore.publishDraft(currentData, 'Published from Live Preview');
        showToast('Draft changes published!');
        setTimeout(() => {
          window.location.href = './index.html';
        }, 700);
      });
    }

    try {
      const { data } = await window.PortfolioStore.getPublicData({ preview: isPreview });
      renderAll(data);
    } catch (err) {
      document.getElementById('portfolio-main').innerHTML = `
        <div class="min-vh-100 d-flex align-items-center justify-content-center p-4">
          <div class="glass-card p-5 text-center" style="max-width: 520px;">
            <i class="bi bi-exclamation-triangle display-4 text-warning mb-3"></i>
            <h4 class="fw-bold mb-2">Could Not Load portfolio-data.json</h4>
            <p class="text-secondary mb-3">${escapeHtml(err.message)}</p>
            <p class="small text-muted mb-0">
              If opening locally, serve this folder over HTTP (e.g. VS Code Live Server or <code>python -m http.server</code>) or deploy to GitHub Pages.
            </p>
          </div>
        </div>
      `;
    }
  };

  document.addEventListener('DOMContentLoaded', init);
})();
