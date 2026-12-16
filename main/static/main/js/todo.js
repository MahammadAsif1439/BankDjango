(() => {
    const storageKey = 'taskflow.tasks';
    const list = document.querySelector('#task-list');
    const emptyState = document.querySelector('#empty-state');
    const modal = document.querySelector('#task-modal');
    const form = document.querySelector('#task-form');
    const titleInput = document.querySelector('#task-title');
    const descriptionInput = document.querySelector('#task-description');
    const priorityInput = document.querySelector('#task-priority');
    const dueDateInput = document.querySelector('#task-due-date');
    const idInput = document.querySelector('#task-id');
    const modalTitle = document.querySelector('#modal-title');
    const modalKicker = document.querySelector('#modal-kicker');
    const saveButtonText = document.querySelector('#save-button-text');
    const toast = document.querySelector('#toast');
    const searchInput = document.querySelector('#task-search');

    let tasks = loadTasks();
    let activeFilter = 'all';
    let toastTimer;

    function loadTasks() {
        try {
            const storedTasks = JSON.parse(localStorage.getItem(storageKey) || '[]');
            return Array.isArray(storedTasks) ? storedTasks : [];
        } catch (error) {
            console.error('TaskFlow could not read saved tasks.', error);
            showToast('Saved tasks could not be loaded.');
            return [];
        }
    }

    function persistTasks() {
        try {
            localStorage.setItem(storageKey, JSON.stringify(tasks));
        } catch (error) {
            console.error('TaskFlow could not save tasks.', error);
            showToast('Changes could not be saved.');
        }
    }

    function showToast(message) {
        clearTimeout(toastTimer);
        toast.textContent = message;
        toast.classList.add('show');
        toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
    }

    function escapeHtml(value) {
        const element = document.createElement('div');
        element.textContent = value;
        return element.innerHTML;
    }

    function formatDate(value) {
        if (!value) return '';
        const date = new Date(`${value}T00:00:00`);
        return new Intl.DateTimeFormat('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
        }).format(date);
    }

    function getVisibleTasks() {
        const query = searchInput.value.trim().toLowerCase();
        return tasks.filter((task) => {
            const matchesFilter =
                activeFilter === 'all' ||
                (activeFilter === 'completed' && task.completed) ||
                (activeFilter === 'pending' && !task.completed);
            const matchesSearch =
                !query ||
                task.title.toLowerCase().includes(query) ||
                task.description.toLowerCase().includes(query);
            return matchesFilter && matchesSearch;
        });
    }

    function renderTasks() {
        const visibleTasks = getVisibleTasks();
        list.innerHTML = visibleTasks.map((task) => `
            <article class="task-item ${task.completed ? 'completed' : ''}" data-id="${task.id}">
                <button class="complete-button" type="button" data-action="toggle"
                    aria-label="${task.completed ? 'Mark task pending' : 'Mark task complete'}">
                    ${task.completed ? '✓' : ''}
                </button>
                <div>
                    <h3 class="task-title">${escapeHtml(task.title)}</h3>
                    ${task.description ? `<p class="task-description">${escapeHtml(task.description)}</p>` : ''}
                    <div class="task-meta">
                        <span class="priority priority-${task.priority}">${task.priority} priority</span>
                        ${task.dueDate ? `<span class="due-date">Due ${formatDate(task.dueDate)}</span>` : ''}
                    </div>
                </div>
                <div class="task-actions">
                    <button class="task-action" type="button" data-action="edit" aria-label="Edit task">✎</button>
                    <button class="task-action delete" type="button" data-action="delete" aria-label="Delete task">×</button>
                </div>
            </article>
        `).join('');

        emptyState.classList.toggle('visible', visibleTasks.length === 0);
        updateStats();
    }

    function updateStats() {
        const completed = tasks.filter((task) => task.completed).length;
        const pending = tasks.length - completed;
        const progress = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
        document.querySelector('#completed-count').textContent = completed;
        document.querySelector('#pending-count').textContent = pending;
        document.querySelector('#progress-percent').textContent = `${progress}%`;
        document.querySelector('#progress-bar').style.width = `${progress}%`;
    }

    function openModal(task = null) {
        form.reset();
        idInput.value = task ? task.id : '';
        titleInput.value = task ? task.title : '';
        descriptionInput.value = task ? task.description : '';
        priorityInput.value = task ? task.priority : 'medium';
        dueDateInput.value = task ? task.dueDate : '';
        modalTitle.textContent = task ? 'Update your task' : 'Add a new task';
        modalKicker.textContent = task ? 'Edit task' : 'Create task';
        saveButtonText.textContent = task ? 'Update task' : 'Save task';
        modal.classList.add('open');
        modal.setAttribute('aria-hidden', 'false');
        setTimeout(() => titleInput.focus(), 200);
    }

    function closeModal() {
        modal.classList.remove('open');
        modal.setAttribute('aria-hidden', 'true');
        document.querySelector('#open-task-form').focus();
    }

    function createTask(taskData) {
        tasks.unshift({
            id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
            completed: false,
            createdAt: new Date().toISOString(),
            ...taskData,
        });
        persistTasks();
        renderTasks();
        showToast('Task saved successfully.');
    }

    function updateTask(id, taskData) {
        tasks = tasks.map((task) =>
            task.id === id ? { ...task, ...taskData } : task
        );
        persistTasks();
        renderTasks();
        showToast('Task updated successfully.');
    }

    function deleteTask(id) {
        const item = list.querySelector(`[data-id="${id}"]`);
        if (item) item.classList.add('removing');
        setTimeout(() => {
            tasks = tasks.filter((task) => task.id !== id);
            persistTasks();
            renderTasks();
            showToast('Task deleted.');
        }, 280);
    }

    document.querySelector('#open-task-form').addEventListener('click', () => openModal());
    document.querySelector('#close-task-form').addEventListener('click', closeModal);

    modal.addEventListener('click', (event) => {
        if (event.target === modal) closeModal();
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && modal.classList.contains('open')) closeModal();
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const taskData = {
            title: titleInput.value.trim(),
            description: descriptionInput.value.trim(),
            priority: priorityInput.value,
            dueDate: dueDateInput.value,
        };

        if (!taskData.title) {
            titleInput.focus();
            showToast('Please enter a task title.');
            return;
        }

        if (idInput.value) {
            updateTask(idInput.value, taskData);
        } else {
            createTask(taskData);
        }
        closeModal();
    });

    list.addEventListener('click', (event) => {
        const button = event.target.closest('[data-action]');
        if (!button) return;

        const item = button.closest('[data-id]');
        const id = item.dataset.id;
        const task = tasks.find((entry) => entry.id === id);
        if (!task) return;

        if (button.dataset.action === 'toggle') {
            updateTask(id, { completed: !task.completed });
            showToast(task.completed ? 'Task moved to pending.' : 'Task completed!');
        } else if (button.dataset.action === 'edit') {
            openModal(task);
        } else if (button.dataset.action === 'delete') {
            deleteTask(id);
        }
    });

    document.querySelector('.filters').addEventListener('click', (event) => {
        const button = event.target.closest('[data-filter]');
        if (!button) return;
        activeFilter = button.dataset.filter;
        document.querySelectorAll('[data-filter]').forEach((filterButton) =>
            filterButton.classList.toggle('active', filterButton === button)
        );
        renderTasks();
    });

    searchInput.addEventListener('input', renderTasks);
    renderTasks();
})();
