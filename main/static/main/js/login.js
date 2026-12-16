(() => {
    const passwordInput = document.querySelector('#id_password');
    const toggleButton = document.querySelector('#toggle-password');

    toggleButton?.addEventListener('click', () => {
        const isPassword = passwordInput.type === 'password';
        passwordInput.type = isPassword ? 'text' : 'password';
        toggleButton.textContent = isPassword ? 'Hide' : 'Show';
        toggleButton.setAttribute(
            'aria-label',
            isPassword ? 'Hide password' : 'Show password'
        );
    });
})();
