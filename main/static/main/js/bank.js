(() => {
    const path = window.location.pathname;
    const routes = [
        ['customers', '/customers/'],
        ['accounts', '/accounts/'],
        ['transactions', '/transactions/'],
        ['loans', '/loans/'],
        ['dashboard', '/'],
    ];

    const activeRoute = routes.find(([, route]) =>
        route === '/' ? path === '/' : path.startsWith(route)
    );
    if (activeRoute) {
        document.querySelector(`[data-route="${activeRoute[0]}"]`)?.classList.add('active');
    }

    document.querySelectorAll('[data-table-search]').forEach((input) => {
        const table = document.querySelector(input.dataset.tableSearch);
        if (!table) return;

        input.addEventListener('input', () => {
            const query = input.value.trim().toLowerCase();
            let visibleRows = 0;
            table.querySelectorAll('[data-searchable]').forEach((row) => {
                const matches = row.textContent.toLowerCase().includes(query);
                row.hidden = !matches;
                if (matches) visibleRows += 1;
            });

            const emptyMessage = table.querySelector('[data-no-results]');
            if (emptyMessage) {
                emptyMessage.hidden = visibleRows !== 0;
            }
        });
    });

    const observer = 'IntersectionObserver' in window
        ? new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('revealed');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: .12 })
        : null;

    document.querySelectorAll('.reveal-on-scroll').forEach((element) => {
        if (observer) observer.observe(element);
        else element.classList.add('revealed');
    });
})();
