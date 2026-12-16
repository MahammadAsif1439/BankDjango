(() => {
    const launcher = document.querySelector('#agent-launcher');
    const windowElement = document.querySelector('#agent-window');
    const closeButton = document.querySelector('#agent-close');
    const form = document.querySelector('#agent-form');
    const input = document.querySelector('#agent-input');
    const messages = document.querySelector('#agent-messages');
    const suggestions = document.querySelector('#agent-suggestions');
    const robot = document.querySelector('#nexus-agent');
    const robotWhisper = document.querySelector('#robot-whisper');
    const robotMood = document.querySelector('#robot-mood');
    const robotToy = document.querySelector('.robot-toy');

    if (!launcher || !windowElement || !form || !input || !messages) return;

    const expressions = [
        'robot-idle',
        'robot-curious',
        'robot-listening',
        'robot-happy',
        'robot-thinking',
        'robot-sad',
        'robot-blink'
    ];
    let whisperTimer;
    let expressionTimer;
    let pointerFrame;
    let lastPointerTarget = null;
    let lastWhisperAt = 0;
    let lastWhisperText = '';
    const focusedControls = new WeakSet();

    const pageNames = [
        ['/tasks/', 'TaskFlow'],
        ['/customers/', 'Customers'],
        ['/accounts/', 'Accounts'],
        ['/transactions/', 'Transactions'],
        ['/loans/', 'Loans'],
        ['/admin/', 'Admin'],
        ['/login/', 'Staff Login'],
        ['/', 'Overview']
    ];

    function currentPageName() {
        return pageNames.find(([path]) =>
            path === '/' ? window.location.pathname === '/' : window.location.pathname.startsWith(path)
        )?.[1] || 'Nexus Bank';
    }

    function setExpression(expression, duration = 1800) {
        if (!robot) return;
        expressions.forEach((name) => robot.classList.remove(name));
        robot.classList.add(`robot-${expression}`);
        if (robotMood) {
            const moods = {
                idle: 'Your friendly guide',
                curious: 'Looking with you',
                listening: 'I’m listening',
                happy: 'Great job!',
                thinking: 'Thinking...',
                sad: 'Oops, let’s fix it'
            };
            robotMood.textContent = moods[expression] || moods.idle;
        }

        clearTimeout(expressionTimer);
        if (expression !== 'idle' && expression !== 'listening') {
            expressionTimer = setTimeout(() => setExpression('idle', 0), duration);
        }
    }

    function say(text, expression = 'curious', force = false) {
        if (!robotWhisper || !text) return;
        const now = Date.now();
        if (!force && (text === lastWhisperText || now - lastWhisperAt < 650)) return;

        lastWhisperText = text;
        lastWhisperAt = now;
        robotWhisper.textContent = text;
        robotWhisper.classList.add('visible');
        setExpression(expression, 2200);

        clearTimeout(whisperTimer);
        whisperTimer = setTimeout(() => {
            robotWhisper.classList.remove('visible');
        }, 3300);
    }

    function controlLabel(control) {
        const explicit = control.getAttribute('aria-label') || control.getAttribute('title');
        if (explicit) return explicit.trim();

        if (control.labels?.length) {
            const label = control.labels[0].textContent.trim();
            if (label) return label;
        }

        const text = (control.innerText || control.textContent || '').replace(/\s+/g, ' ').trim();
        if (text) return text.slice(0, 60);
        return control.getAttribute('placeholder') || control.value || 'this control';
    }

    function describeHover(control) {
        if (control.matches('input:not([type="submit"]), textarea, select')) {
            const label = controlLabel(control);
            return `This is the ${label} field. I’m following along.`;
        }

        const label = controlLabel(control);
        if (control.matches('a[href]')) return `“${label}” opens another section.`;
        if (control.matches('[role="switch"], input[type="checkbox"], input[type="radio"]')) {
            return `This switch controls ${label.toLowerCase()}.`;
        }
        return `You can use “${label}” here.`;
    }

    function describeClick(control) {
        const label = controlLabel(control);
        const normalized = label.toLowerCase();

        if (/log.?out|sign out/.test(normalized)) {
            return ['Signing you out securely. See you soon!', 'happy'];
        }
        if (/complete task|mark task complete/.test(normalized)) {
            return ['One more task completed. Nice work!', 'happy'];
        }
        if (/delete|remove/.test(normalized)) {
            return ['Okay, removing that item now.', 'thinking'];
        }
        if (/add new task|new customer|new account|new transaction|new loan|create/.test(normalized)) {
            return ['Let’s open the form. Add the details and I’ll stay with you.', 'happy'];
        }
        if (/save|update/.test(normalized)) {
            return ['I’m right here while you save your changes.', 'happy'];
        }
        if (/show password|hide password/.test(normalized)) {
            return ['You can check the password, then hide it again when you’re done.', 'curious'];
        }
        if (/sign in|login/.test(normalized)) {
            return ['Checking your staff sign-in securely…', 'thinking'];
        }
        if (control.matches('a[href]')) {
            return [`Let’s open ${label}.`, 'happy'];
        }
        return [`You selected “${label}”. I’m following along.`, 'happy'];
    }

    function describeForm(control) {
        if (control.id === 'task-form') {
            return ['Your task is being saved. I’ll keep an eye on it!', 'thinking'];
        }
        if (control.matches('.login-card form')) {
            return ['Checking your staff sign-in securely…', 'thinking'];
        }
        return ['Form submitted. I’m here if you need help.', 'thinking'];
    }

    function positionRobotEyes(event) {
        if (!robotToy || pointerFrame) return;
        pointerFrame = requestAnimationFrame(() => {
            pointerFrame = null;
            const face = robotToy.querySelector('.robot-head');
            if (!face) return;

            const rect = face.getBoundingClientRect();
            const x = Math.max(-3, Math.min(3, ((event.clientX - (rect.left + rect.width / 2)) / (window.innerWidth / 2)) * 3));
            const y = Math.max(-2, Math.min(2, ((event.clientY - (rect.top + rect.height / 2)) / (window.innerHeight / 2)) * 2));
            robotToy.style.setProperty('--look-x', `${x}px`);
            robotToy.style.setProperty('--look-y', `${y}px`);
        });
    }

    document.addEventListener('pointermove', positionRobotEyes, { passive: true });

    document.addEventListener('pointerover', (event) => {
        const control = event.target.closest('a[href], button, input, textarea, select, [role="button"], [role="switch"]');
        if (!control || control.closest('#nexus-agent') || control === lastPointerTarget) return;

        lastPointerTarget = control;
        setExpression('curious');
        if (control.matches('button, a[href], [role="button"], [role="switch"]')) {
            say(describeHover(control), 'curious');
        }
    });

    document.addEventListener('pointerout', (event) => {
        const control = event.target.closest('a[href], button, input, textarea, select, [role="button"], [role="switch"]');
        if (control && !control.contains(event.relatedTarget) && control === lastPointerTarget) {
            lastPointerTarget = null;
        }
    });

    document.addEventListener('focusin', (event) => {
        const control = event.target.closest('input, textarea, select');
        if (!control || control.closest('#nexus-agent') || focusedControls.has(control)) return;
        focusedControls.add(control);
        setExpression('listening');
        const label = controlLabel(control);
        say(`I’m listening. Take your time with ${label.toLowerCase()}.`, 'listening', true);
    });

    document.addEventListener('click', (event) => {
        const control = event.target.closest('a[href], button, input[type="submit"], [role="button"], [role="switch"]');
        if (!control || control.closest('#nexus-agent')) return;
        const [message, expression] = describeClick(control);
        say(message, expression, true);
    }, true);

    document.addEventListener('change', (event) => {
        const control = event.target;
        if (!control.matches('select, input[type="checkbox"], input[type="radio"], [role="switch"]')) return;
        if (control.closest('#nexus-agent')) return;
        say(`${controlLabel(control)} updated. I’ve got it!`, 'happy', true);
    });

    document.addEventListener('submit', (event) => {
        const [message, expression] = describeForm(event.target);
        say(message, expression, true);
    }, true);

    const taskToast = document.querySelector('#toast');
    if (taskToast && 'MutationObserver' in window) {
        const toastObserver = new MutationObserver(() => {
            const message = taskToast.textContent.trim();
            if (!message) return;

            if (/could not|failed|error|please enter/i.test(message)) {
                say(`I noticed a problem: ${message}`, 'sad', true);
            } else if (/saved|updated|deleted|completed/i.test(message)) {
                say(`Nice! ${message}`, 'happy', true);
            }
        });
        toastObserver.observe(taskToast, { childList: true, subtree: true, characterData: true });
    }

    const adminMessages = document.querySelector('.messagelist');
    if (adminMessages && 'MutationObserver' in window) {
        const adminObserver = new MutationObserver(() => {
            const message = adminMessages.textContent.trim();
            if (message) say(`Admin update: ${message.slice(0, 100)}`, 'happy', true);
        });
        adminObserver.observe(adminMessages, { childList: true, subtree: true, characterData: true });
    }

    const knowledge = {
        overview: {
            title: 'Overview dashboard',
            text: 'The Overview page is your bank command center. It gives a quick summary of the whole system.',
            steps: [
                'Read customer, account, total balance, and pending-loan cards.',
                'Review recent transactions in the activity table.',
                'Use Quick Actions to open Customers, Accounts, Transactions, or Loans.',
                'Use Manage Records to add or edit records in the Django admin.'
            ],
            link: '/',
            linkText: 'Open Overview'
        },
        customers: {
            title: 'Customers page',
            text: 'Customers stores each bank customer’s profile and links that customer to bank accounts.',
            steps: [
                'Search by customer name, email, phone, or account count.',
                'Click a customer name to open their full profile.',
                'The profile shows all linked accounts and loan history.',
                'Use Add Customer to create a customer in the admin panel.'
            ],
            link: '/customers/',
            linkText: 'Open Customers'
        },
        accounts: {
            title: 'Accounts page',
            text: 'Accounts shows every savings, current, or fixed-deposit account and its current balance.',
            steps: [
                'Search by account number, customer, account type, or status.',
                'Click an account number to view its details.',
                'Account detail shows available balance and recent activity.',
                'Use Add Account in the admin panel to create a new account.'
            ],
            link: '/accounts/',
            linkText: 'Open Accounts'
        },
        transactions: {
            title: 'Transactions page',
            text: 'Transactions is the bank ledger. It records deposits, withdrawals, and transfers in Indian rupees.',
            steps: [
                'Search by date, account, customer, type, amount, or destination.',
                'Deposit adds money to an account.',
                'Withdrawal removes money when sufficient funds exist.',
                'Transfer moves money from one account to another and updates both balances.'
            ],
            link: '/transactions/',
            linkText: 'Open Transactions'
        },
        loans: {
            title: 'Loans page',
            text: 'Loans manages loan applications, terms, interest, monthly payments, and approval status.',
            steps: [
                'Review each loan number, customer, amount, term, and EMI.',
                'Pending loans wait for staff review.',
                'Approve or reject applications from the Django admin.',
                'Approved loans can be linked to a customer-owned disbursement account.'
            ],
            link: '/loans/',
            linkText: 'Open Loans'
        },
        tasks: {
            title: 'TaskFlow page',
            text: 'TaskFlow is your personal task planner. It is separate from bank records and saves tasks in this browser.',
            steps: [
                'Click Add New Task to create a task.',
                'Set a title, description, priority, and optional due date.',
                'Use the check button to complete a task.',
                'Use the edit and delete buttons to update or remove tasks.',
                'Filter All, Pending, or Completed and use Search Tasks.'
            ],
            link: '/tasks/',
            linkText: 'Open TaskFlow'
        },
        login: {
            title: 'Staff login',
            text: 'The login page protects bank records. Only staff or superuser accounts can enter the bank workspace.',
            steps: [
                'Enter your staff username and password.',
                'Use Show to check the password before signing in.',
                'Successful login opens the bank Overview page.',
                'Use Logout to end your staff session.'
            ],
            link: '/login/',
            linkText: 'Open Login'
        },
        admin: {
            title: 'Django admin',
            text: 'The Admin panel is where staff create and edit the underlying bank records.',
            steps: [
                'Add or edit Customers, Accounts, Transactions, and Loans.',
                'Use transaction forms to create valid deposits, withdrawals, and transfers.',
                'Use loan actions to approve or reject pending applications.',
                'The custom bank pages display the saved records.'
            ],
            link: '/admin/',
            linkText: 'Open Admin'
        },
        currency: {
            title: 'Indian rupee formatting',
            text: 'All bank balances, loan amounts, and transaction amounts are displayed in Indian rupees.',
            steps: [
                'The ₹ symbol appears before every bank amount.',
                'Numbers use Indian grouping, such as ₹12,34,567.89.',
                'The database stores decimal values, so balance calculations remain accurate.'
            ]
        },
        security: {
            title: 'Security and staff access',
            text: 'The bank workspace uses Django authentication and staff permissions.',
            steps: [
                'Unauthenticated users are redirected to the staff login page.',
                'Regular users cannot access bank management pages.',
                'Staff members can view bank pages.',
                'Superusers can also access Django admin controls.'
            ]
        }
    };

    const intentRules = [
        ['overview', ['overview', 'dashboard', 'home', 'summary', 'command center']],
        ['customers', ['customer', 'clients', 'profile', 'people']],
        ['accounts', ['account', 'balance', 'savings', 'current', 'fixed deposit']],
        ['transactions', ['transaction', 'deposit', 'withdrawal', 'transfer', 'ledger', 'money']],
        ['loans', ['loan', 'emi', 'interest', 'credit', 'approve', 'reject']],
        ['tasks', ['task', 'todo', 'to-do', 'planner', 'checklist']],
        ['login', ['login', 'sign in', 'signin', 'password', 'logout', 'authentication']],
        ['admin', ['admin', 'django', 'create record', 'edit record', 'manage records']],
        ['currency', ['rupee', 'rupees', 'inr', 'currency', '₹', 'format']],
        ['security', ['security', 'staff', 'permission', 'access', 'protected']]
    ];

    function normalize(value) {
        return value.toLowerCase().replace(/[^\w\s₹-]/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function detectIntent(question) {
        const normalized = normalize(question);
        let bestIntent = null;
        let bestScore = 0;

        intentRules.forEach(([intent, keywords]) => {
            const score = keywords.reduce((total, keyword) =>
                total + (normalized.includes(keyword) ? keyword.length : 0), 0
            );
            if (score > bestScore) {
                bestIntent = intent;
                bestScore = score;
            }
        });

        return bestIntent;
    }

    function openAgent() {
        windowElement.classList.add('open');
        windowElement.setAttribute('aria-hidden', 'false');
        launcher.setAttribute('aria-expanded', 'true');
        setExpression('happy');
        setTimeout(() => input.focus(), 220);
    }

    function closeAgent() {
        windowElement.classList.remove('open');
        windowElement.setAttribute('aria-hidden', 'true');
        launcher.setAttribute('aria-expanded', 'false');
        setExpression('idle');
        launcher.focus();
    }

    function appendUserMessage(text) {
        const article = document.createElement('article');
        article.className = 'agent-message user-message';

        const content = document.createElement('div');
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        content.appendChild(paragraph);
        article.appendChild(content);
        messages.appendChild(article);
        messages.scrollTop = messages.scrollHeight;
    }

    function appendTyping() {
        setExpression('thinking');
        const article = document.createElement('article');
        article.className = 'agent-message bot-message';
        article.dataset.typing = 'true';

        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.textContent = '✦';

        const content = document.createElement('div');
        const dots = document.createElement('div');
        dots.className = 'typing-dots';
        dots.innerHTML = '<i></i><i></i><i></i>';
        content.appendChild(dots);
        article.append(avatar, content);
        messages.appendChild(article);
        messages.scrollTop = messages.scrollHeight;
    }

    function appendBotAnswer(answer) {
        const typing = messages.querySelector('[data-typing="true"]');
        if (typing) typing.remove();

        const article = document.createElement('article');
        article.className = 'agent-message bot-message';

        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.textContent = '✦';

        const content = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = answer.title;

        const description = document.createElement('p');
        description.textContent = answer.text;

        const list = document.createElement('ul');
        answer.steps.forEach((step) => {
            const item = document.createElement('li');
            item.textContent = step;
            list.appendChild(item);
        });

        content.append(title, description, list);

        if (answer.link) {
            const link = document.createElement('a');
            link.href = answer.link;
            link.textContent = `${answer.linkText || 'Open page'} →`;
            content.appendChild(link);
        }

        article.append(avatar, content);
        messages.appendChild(article);
        messages.scrollTop = messages.scrollHeight;
        setExpression('happy');
        say(`Here’s what I know about ${answer.title.toLowerCase()}.`, 'happy');
    }

    function getAnswer(question) {
        const normalized = normalize(question);
        const intent = detectIntent(normalized);

        if (intent) return knowledge[intent];

        if (/(hello|hi|hey|good morning|good evening)/.test(normalized)) {
            return {
                title: 'Hello!',
                text: 'I can guide you through every part of Nexus Bank.',
                steps: [
                    'Ask “Explain overview”.',
                    'Ask “How do customers work?”',
                    'Ask “How do transactions work?”',
                    'Ask “How do tasks work?”'
                ]
            };
        }

        if (/(what can you do|help|guide|start)/.test(normalized)) {
            return {
                title: 'How I can help',
                text: 'I explain each template and the actions available on it.',
                steps: [
                    'Overview: dashboard, totals, recent activity, and quick actions.',
                    'Customers: profiles, account ownership, and loan history.',
                    'Accounts: balances, status, and transaction history.',
                    'Transactions: deposits, withdrawals, transfers, and ledger search.',
                    'Loans: applications, terms, EMI, approval, and rejection.',
                    'Tasks: create, update, complete, search, filter, and delete.'
                ]
            };
        }

        return {
            title: 'I can explain that in website terms',
            text: 'Try asking about one of the main sections, or use one of the quick questions below.',
            steps: [
                'Overview or dashboard',
                'Customers',
                'Accounts',
                'Transactions',
                'Loans',
                'Tasks',
                'Login or Admin'
            ]
        };
    }

    function askQuestion(question) {
        const cleanQuestion = question.trim();
        if (!cleanQuestion) return;

        appendUserMessage(cleanQuestion);
        appendTyping();
        say('Let me think about that…', 'thinking', true);

        const answer = getAnswer(cleanQuestion);
        setTimeout(() => appendBotAnswer(answer), 520);
    }

    launcher.addEventListener('click', () =>
        windowElement.classList.contains('open') ? closeAgent() : openAgent()
    );
    closeButton?.addEventListener('click', closeAgent);

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        askQuestion(input.value);
        input.value = '';
    });

    suggestions?.addEventListener('click', (event) => {
        const button = event.target.closest('[data-question]');
        if (!button) return;
        askQuestion(button.dataset.question);
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && windowElement.classList.contains('open')) {
            closeAgent();
        }
    });

    const focusedControl = document.activeElement?.closest('input:not([type="hidden"]), textarea, select');
    if (focusedControl && !focusedControl.closest('#nexus-agent')) {
        setExpression('listening');
        say(`Welcome to ${currentPageName()}. I’m listening while you use ${controlLabel(focusedControl).toLowerCase()}.`, 'listening', true);
    } else {
        setTimeout(() => {
            if (!robotWhisper.classList.contains('visible')) {
                say(`Welcome to ${currentPageName()}. Hover over a control and I’ll guide you.`, 'happy');
            }
        }, 1100);
    }
})();
