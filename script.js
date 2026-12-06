lucide.createIcons();

const menuButton = document.querySelector('.menu-toggle');
const navLinks = document.querySelector('.nav-links');

menuButton?.addEventListener('click', () => {
  const open = navLinks.classList.toggle('open');
  document.body.classList.toggle('menu-open', open);
  menuButton.setAttribute('aria-expanded', open);
  menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  menuButton.innerHTML = open ? '<i data-lucide="x"></i>' : '<i data-lucide="menu"></i>';
  lucide.createIcons();
});

document.querySelectorAll('.nav-links a').forEach(link => {
  link.addEventListener('click', () => {
    navLinks.classList.remove('open');
    document.body.classList.remove('menu-open');
    menuButton?.setAttribute('aria-expanded', 'false');
    menuButton?.setAttribute('aria-label', 'Open menu');
    if (menuButton) {
      menuButton.innerHTML = '<i data-lucide="menu"></i>';
      lucide.createIcons();
    }
  });
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navLinks?.classList.contains('open')) {
    navLinks.classList.remove('open');
    document.body.classList.remove('menu-open');
    menuButton?.setAttribute('aria-expanded', 'false');
    menuButton?.setAttribute('aria-label', 'Open menu');
    if (menuButton) {
      menuButton.innerHTML = '<i data-lucide="menu"></i>';
      lucide.createIcons();
    }
  }
});

const bindFilters = () => {
  const filters = document.querySelectorAll('.filter');
  const cards = document.querySelectorAll('.car-card');

  filters.forEach(filter => {
    filter.addEventListener('click', () => {
      filters.forEach(item => item.classList.remove('active'));
      filter.classList.add('active');
      const category = filter.dataset.filter;

      cards.forEach(card => {
        card.classList.toggle('hidden', category !== 'all' && card.dataset.category !== category);
      });
    });
  });
};

bindFilters();

const bindHearts = () => {
  document.querySelectorAll('.heart').forEach(button => {
    button.addEventListener('click', () => {
      button.classList.toggle('saved');
      button.setAttribute('aria-label', button.classList.contains('saved') ? 'Remove saved vehicle' : 'Save vehicle');
    });
  });
};
bindHearts();

const sections = document.querySelectorAll('main section[id], main section[id] ~ section[id], #top');
const navItems = document.querySelectorAll('.nav-links a');

window.addEventListener('scroll', () => {
  let current = '';
  sections.forEach(section => {
    if (window.scrollY >= section.offsetTop - 180) current = section.id;
  });
  navItems.forEach(link => {
    link.classList.toggle('active', link.getAttribute('href') === `#${current}`);
  });
}, { passive: true });

const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
})[character]);

const formatPrice = (value) => {
  const number = Number(value);
  return Number.isFinite(number)
    ? `GHS ${number.toLocaleString('en-GH')}`
    : 'Price on request';
};

async function loadVehicles() {
  const config = window.MR_PAUL_SUPABASE;
  if (!config || config.url.includes('YOUR_SUPABASE') || !window.supabase) return;

  const client = window.supabase.createClient(config.url, config.anonKey);
  const { data, error } = await client
    .from('vehicles')
    .select('*')
    .eq('is_available', true)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Could not load vehicles:', error.message);
    return;
  }

  if (!data?.length) return;

  const grid = document.querySelector('.car-grid');
  grid.innerHTML = data.map(vehicle => {
    const media = Array.isArray(vehicle.media) ? vehicle.media : [];
    const image = media.find(item => item.type?.startsWith('image'))?.url;
    const category = (vehicle.category || 'suv').toLowerCase();
    const message = `Hello Mr. Paul, I'm interested in the ${vehicle.name}. Is it still available?`;

    return `
      <article class="car-card" data-category="${escapeHtml(category)}">
        <div class="car-image">
          <span class="status">${vehicle.is_available ? 'Available' : 'Sold'}</span>
          ${image
        ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(vehicle.name)}" loading="lazy" />`
        : '<div class="media-placeholder"><i data-lucide="car-front"></i></div>'}
          <button class="heart" aria-label="Save vehicle"><i data-lucide="heart"></i></button>
        </div>
        <div class="car-details">
          <div>
            <p class="car-type">${escapeHtml(vehicle.category || 'Vehicle')} · ${escapeHtml(vehicle.transmission || 'Automatic')}</p>
            <h3>${escapeHtml(vehicle.name)}</h3>
          </div>
          <div class="car-meta">
            <span><i data-lucide="fuel"></i> ${escapeHtml(vehicle.fuel || 'Petrol')}</span>
            ${vehicle.mileage ? `<span><i data-lucide="gauge"></i> ${escapeHtml(vehicle.mileage)}</span>` : ''}
          </div>
          <div class="car-footer">
            <strong>${escapeHtml(formatPrice(vehicle.price))}</strong>
            <a href="https://wa.me/233559540439?text=${encodeURIComponent(message)}" target="_blank" rel="noopener" aria-label="Inquire about ${escapeHtml(vehicle.name)}">
              <i data-lucide="arrow-up-right"></i>
            </a>
          </div>
        </div>
      </article>`;
  }).join('');

  bindFilters();
  bindHearts();
  prepareReveals();
  lucide.createIcons();
}

loadVehicles();

const revealTargets = () => document.querySelectorAll('.stats article, .section-heading, .filters, .car-card, .about-image, .about-copy, .contact-panel, footer');

const revealObserver = 'IntersectionObserver' in window
  ? new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px' })
  : null;

const prepareReveals = () => {
  revealTargets().forEach((element, index) => {
    if (revealObserver) {
      element.classList.add('reveal-ready');
      element.style.transitionDelay = `${Math.min(index % 4, 3) * 70}ms`;
      revealObserver.observe(element);
    }
  });
};

prepareReveals();
