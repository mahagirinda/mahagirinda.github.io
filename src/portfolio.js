(() => {
    const find = selector => document.querySelector(selector);
    const all = selector => [...document.querySelectorAll(selector)];
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const themeButton = find('#themeToggle');
    const viewer = find('#imageModal');
    let scroll;

    // Keep native touch momentum, keyboard scrolling and reduced-motion navigation.
    function configureScroll() {
        scroll?.destroy();
        scroll = null;
        if (reducedMotion.matches || !window.Lenis) return;
        scroll = new window.Lenis({
            autoRaf: true,
            lerp: .115,
            syncTouch: false,
            allowNestedScroll: true
        });
        if (viewer.open) scroll.stop();
    }

    function moveTo(target) {
        if (!scroll) return target.scrollIntoView();
        scroll.resize();
        const distance = Math.abs(target.getBoundingClientRect().top);
        scroll.scrollTo(target, {
            duration: Math.min(1.05, .5 + distance / 5000),
            easing: t => t * t * (3 - 2 * t)
        });
    }
    reducedMotion.addEventListener('change', configureScroll);
    document.addEventListener('click', event => {
        if (!scroll || event.defaultPrevented || event.button !== 0 ||
            event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target.closest('a[href^="#"]');
        const target = link && document.getElementById(link.hash.slice(1));
        if (!target || target instanceof HTMLDetailsElement) return;
        event.preventDefault();
        if (location.hash !== link.hash) history.pushState(null, '', link.hash);
        target.focus({ preventScroll: true });
        moveTo(target);
    });

    function refreshTheme() {
        setTheme(chosenTheme || (systemDark.matches ? 'dark' : 'light'));
        themeButton.setAttribute('aria-pressed', root.dataset.theme === 'dark');
    }
    refreshTheme();
    systemDark.addEventListener('change', refreshTheme);
    themeButton.addEventListener('click', () => {
        chosenTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
        try { localStorage.setItem('theme', chosenTheme); } catch {}
        refreshTheme();
    });
    find('#year').textContent = new Date().getFullYear();

    // Keep the compact navigation reachable by keyboard, including when dismissed.
    const header = find('.masthead');
    const menu = find('#menuToggle');
    const nav = find('#navigation');
    const links = all('#navigation a');
    const sections = links.map(link => find(link.hash));
    function showMenu(open) {
        menu.setAttribute('aria-expanded', open);
        nav.classList.toggle('is-open', open);
    }
    menu.addEventListener('click', event => {
        const open = !nav.classList.contains('is-open');
        showMenu(open);
        if (open && event.detail === 0) links[0].focus();
    });
    document.addEventListener('click', event => {
        if (!header.contains(event.target) || event.target.closest('a')) showMenu(false);
    });
    header.addEventListener('focusout', event => {
        if (event.relatedTarget && !header.contains(event.relatedTarget)) showMenu(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && nav.classList.contains('is-open')) {
            showMenu(false);
            menu.focus();
        }
    });

    function highlightSection() {
        const atEnd = window.scrollY + innerHeight >= root.scrollHeight - 4;
        let active = 0;
        sections.forEach((section, i) => {
            if (section.getBoundingClientRect().top <= header.offsetHeight + 60 || atEnd) active = i;
        });
        if (!links[active].hasAttribute('aria-current')) {
            links.forEach(link => link.removeAttribute('aria-current'));
            links[active].setAttribute('aria-current', 'location');
        }
    }
    window.addEventListener('scroll', highlightSection, { passive: true });
    window.addEventListener('resize', highlightSection);

    // The featured views reuse the archive's pictures and accessible captions.
    const features = all('.feature');
    let current = 0;
    const pad = number => String(number).padStart(2, '0');
    const workCount = find('#workCount');
    const formatWorkCount = () => pad(current + 1) + ' / ' + pad(features.length);
    workCount.textContent = formatWorkCount();

    function enter(element, axis, distance) {
        if (reducedMotion.matches || !element.animate) return;
        element.getAnimations().forEach(animation => animation.cancel());
        element.animate([
            { opacity: 0, transform: 'translate' + axis + '(' + distance + 'px)' },
            { opacity: 1, transform: 'translate' + axis + '(0)' }
        ], { duration: 520, easing: 'cubic-bezier(.2,.72,.17,1)' });
    }

    function changeView(feature, choice) {
        const summaries = feature.querySelectorAll('[data-project]');
        const summary = summaries[choice];
        const project = document.getElementById(summary.dataset.project);
        const picture = project.querySelector('.preview').cloneNode(true);
        picture.querySelector('img').loading = 'eager';
        feature.querySelector('.feature-art').replaceChildren(picture);
        feature.querySelector('.text-link').href = project.querySelector('.text-link').href;
        feature.querySelectorAll('.choices button').forEach((button, i) => {
            button.setAttribute('aria-pressed', i === choice);
            summaries[i].setAttribute('aria-hidden', i !== choice);
        });
        return summary;
    }
    features.forEach(feature => {
        feature.querySelectorAll('.choices button').forEach((button, choice) => {
            button.addEventListener('click', () => {
                if (button.getAttribute('aria-pressed') === 'true') return;
                const summary = changeView(feature, choice);
                find('#workStatus').textContent = summary.textContent;
                enter(summary, 'Y', 6);
                enter(feature.querySelector('.feature-art'), 'Y', 12);
            });
        });
    });
    all('[data-step]').forEach(button => button.addEventListener('click', () => {
        const step = Number(button.dataset.step);
        features[current].hidden = true;
        current = (current + step + features.length) % features.length;
        const feature = features[current];
        if (feature.querySelector('.choices') && !feature.querySelector('img')) changeView(feature, 0);
        feature.hidden = false;
        workCount.textContent = formatWorkCount();
        find('#workStatus').textContent = workCount.textContent + ' ' + feature.querySelector('h3').textContent;
        enter(feature.querySelector('.feature-copy'), 'Y', 12);
        enter(feature.querySelector('.feature-art'), 'X', 18 * step);
    }));

    // The archive is fully readable without JavaScript. Filtering only changes visibility.
    const projects = all('#projectList details');
    const filters = all('[data-filter]');
    const picker = find('#projectFilter');
    filters.forEach(button => {
        const category = button.dataset.filter;
        picker.add(new Option(category === 'all' ? 'All projects' : button.textContent, category));
    });
    const more = find('#showAll');
    const archive = find('#archive');
    const initialCount = 6;
    function displayProjects(category, expanded = false) {
        const limited = category === 'all' && !expanded;
        const matches = projects.filter(project => category === 'all' || project.dataset.category === category);
        let visible = 0;
        projects.forEach(project => {
            project.hidden = !matches.includes(project) || (limited && visible >= initialCount);
            if (project.hidden) project.open = false;
            else visible++;
        });
        filters.forEach(item => item.setAttribute('aria-pressed', item.dataset.filter === category));
        picker.value = category;
        more.hidden = category !== 'all' || matches.length <= initialCount;
        more.setAttribute('aria-expanded', expanded);
        more.textContent = expanded ? 'Show fewer projects' : 'View all projects';
        find('#resultCount').textContent = visible + ' of ' + projects.length + ' projects';
    }
    function filterProjects(category) {
        displayProjects(category);
        enter(find('#projectList'), 'Y', 8);
    }
    picker.addEventListener('change', () => filterProjects(picker.value));
    filters.forEach(button => button.addEventListener('click', () => filterProjects(button.dataset.filter)));
    more.addEventListener('click', () => {
        const expand = more.getAttribute('aria-expanded') !== 'true';
        displayProjects('all', expand);
        if (!expand) {
            moveTo(archive);
            const control = picker.offsetWidth ? picker : filters[0];
            control.focus({ preventScroll: true });
        } else {
            projects[initialCount].querySelector('summary').focus({ preventScroll: true });
        }
    });
    find('#marketLink').addEventListener('click', () => displayProjects('enterprise'));
    displayProjects('all');

    function openAnchor() {
        const target = document.getElementById(location.hash.slice(1));
        if (!(target instanceof HTMLDetailsElement)) return;
        if (target.hidden) displayProjects(target.dataset.category);
        target.open = true;
        target.scrollIntoView({ behavior: 'instant' });
    }
    window.addEventListener('hashchange', openAnchor);

    // Native dialog manages focus restoration, background inertness and Escape.
    const image = find('#modalImage');
    const zoom = find('#zoom');
    const viewport = find('.viewer-content');
    document.addEventListener('click', event => {
        const link = event.target.closest('a.preview');
        if (!link || !viewer.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        image.src = link.href;
        image.alt = link.querySelector('img').alt;
        find('#modalCaption').textContent = link.getAttribute('aria-label').replace(/^Preview /, '');
        zoom.setAttribute('aria-pressed', 'false');
        viewer.showModal();
        scroll?.stop();
        viewport.scrollTo(0, 0);
    });
    zoom.addEventListener('click', event => {
        const zoomIn = zoom.getAttribute('aria-pressed') !== 'true';
        const rect = image.getBoundingClientRect();
        const x = event.detail ? (event.clientX - rect.left) / rect.width : .5;
        const y = event.detail ? (event.clientY - rect.top) / rect.height : .5;
        zoom.setAttribute('aria-pressed', zoomIn);
        viewport.scrollTo(zoomIn ? x * image.clientWidth - viewport.clientWidth / 2 : 0,
                          zoomIn ? y * image.clientHeight - viewport.clientHeight / 2 : 0);
    });
    find('#closeModal').addEventListener('click', () => viewer.close());
    viewer.addEventListener('close', () => scroll?.start());
    viewer.addEventListener('click', event => {
        if (event.target === viewer) viewer.close();
    });

    root.classList.add('interactive');
    openAnchor();
    configureScroll();
    highlightSection();
    if (!reducedMotion.matches && 'IntersectionObserver' in window) {
        const observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                entry.target.classList.add('in-view');
                observer.unobserve(entry.target);
            }
        });
        all('.reveal').forEach(element => observer.observe(element));
    }
})();
