(() => {

    lucide.createIcons();

    const config = window.MR_PAUL_SUPABASE;
    const loginView = document.querySelector('#loginView');
    const dashboardView = document.querySelector('#dashboardView');
    const loginForm = document.querySelector('#loginForm');
    const loginMessage = document.querySelector('#loginMessage');
    const publishMessage = document.querySelector('#publishMessage');
    const loginButton = loginForm.querySelector('button[type="submit"]');

    const setupMissing =
        !config ||
        !window.supabase ||
        !config.url ||
        config.url.includes('YOUR_SUPABASE') ||
        !config.anonKey ||
        config.anonKey.includes('YOUR_SUPABASE');

    const supabase = setupMissing
        ? null
        : window.supabase.createClient(config.url, config.anonKey);

    if (setupMissing) {
        loginMessage.textContent = 'Setup incomplete: add your Supabase project URL and anon key to supabase-config.js.';
        loginButton.disabled = true;
    }

    async function refreshSession() {
        if (!supabase) return;

        const { data, error } = await supabase.auth.getSession();
        if (error) {
            loginMessage.textContent = `Session error: ${error.message}`;
            return;
        }

        const signedIn = Boolean(data.session);
        loginView.classList.toggle('hidden', signedIn);
        dashboardView.classList.toggle('hidden', !signedIn);
        if (signedIn) loadAdminVehicles();
    }

    loginForm.addEventListener('submit', async event => {
        event.preventDefault();

        if (!supabase) {
            loginMessage.textContent = 'Supabase is not configured.';
            return;
        }

        loginButton.disabled = true;
        loginMessage.textContent = 'Signing in…';

        const email = document.querySelector('#email').value.trim();
        const password = document.querySelector('#password').value;

        const { error } = await supabase.auth.signInWithPassword({ email, password });

        if (error) {
            const lowerMessage = error.message.toLowerCase();

            if (lowerMessage.includes('email not confirmed')) {
                loginMessage.textContent = 'Login blocked: confirm the admin email in Supabase Authentication > Users.';
            } else if (lowerMessage.includes('invalid login credentials')) {
                loginMessage.textContent = 'Invalid email or password. The account must exist in Supabase Authentication > Users.';
            } else if (lowerMessage.includes('email provider') || lowerMessage.includes('provider')) {
                loginMessage.textContent = 'Email/password login is disabled. Enable Email provider in Supabase Authentication > Providers.';
            } else {
                loginMessage.textContent = error.message;
            }

            loginButton.disabled = false;
            return;
        }

        loginButton.disabled = false;
        loginMessage.textContent = '';
        await refreshSession();
    });

    if (supabase) {
        supabase.auth.onAuthStateChange((_event, session) => {
            loginView.classList.toggle('hidden', Boolean(session));
            dashboardView.classList.toggle('hidden', !session);
        });
    }

    refreshSession();

    document.querySelector('#signOut').addEventListener('click', async () => {
        if (!supabase) return;
        await supabase.auth.signOut();
        await refreshSession();
    });

    const mediaInput = document.querySelector('#mediaFiles');
    const preview = document.querySelector('#uploadPreview');

    mediaInput.addEventListener('change', () => {
        preview.innerHTML = '';
        [...mediaInput.files].forEach(file => {
            const item = document.createElement('div');
            item.className = 'preview-item';
            const url = URL.createObjectURL(file);
            if (file.type.startsWith('video')) {
                item.innerHTML = `<video src="${url}" muted></video><button type="button" aria-label="Remove"><i data-lucide="x"></i></button>`;
            } else {
                item.innerHTML = `<img src="${url}" alt="Upload preview" /><button type="button" aria-label="Remove"><i data-lucide="x"></i></button>`;
            }
            item.querySelector('button').addEventListener('click', () => item.remove());
            preview.appendChild(item);
        });
        lucide.createIcons();
    });

    document.querySelector('#vehicleForm').addEventListener('submit', async event => {
        event.preventDefault();
        if (!supabase) return;

        // event.currentTarget becomes null after an await, so keep the form in a variable.
        const formEl = event.currentTarget;
        const button = document.querySelector('#publishButton');
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();

        if (sessionError || !sessionData.session) {
            publishMessage.textContent = 'Please sign out and sign back in before publishing.';
            return;
        }

        button.disabled = true;
        publishMessage.textContent = 'Publishing…';

        let insertedId = null;
        let finished = false;

        try {
            const form = new FormData(formEl);
            const vehicle = {
                name: form.get('name'),
                category: form.get('category'),
                price: Number(form.get('price')),
                transmission: form.get('transmission'),
                fuel: form.get('fuel'),
                mileage: form.get('mileage'),
                is_available: form.has('is_available'),
            };

            const { data: inserted, error: insertError } = await supabase
                .from('vehicles')
                .insert(vehicle)
                .select()
                .single();

            if (insertError) throw insertError;
            insertedId = inserted.id;

            const media = [];
            for (const file of [...mediaInput.files]) {
                const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
                const path = `${inserted.id}/${Date.now()}-${safeName}`;
                const { error: uploadError } = await supabase.storage
                    .from(config.storageBucket)
                    .upload(path, file, { cacheControl: '3600', upsert: false });
                if (uploadError) throw uploadError;

                const { data: publicUrl } = supabase.storage
                    .from(config.storageBucket)
                    .getPublicUrl(path);

                media.push({ type: file.type, url: publicUrl.publicUrl });
            }

            if (media.length) {
                const { error: updateError } = await supabase
                    .from('vehicles')
                    .update({ media })
                    .eq('id', inserted.id);
                if (updateError) throw updateError;
            }

            finished = true;
            publishMessage.textContent = 'Vehicle published successfully.';
            formEl.reset();
            preview.innerHTML = '';
        } catch (error) {
            // If something failed after the car row was created, remove the half-finished row
            // so you don't end up with duplicates when you try again.
            if (insertedId && !finished) {
                await supabase.from('vehicles').delete().eq('id', insertedId);
            }

            const message = String(error.message || error);
            if (/permission denied|row-level security|not authorized/i.test(message)) {
                publishMessage.textContent = 'Permission denied. Run the updated supabase.sql in Supabase, then sign out and sign back in.';
            } else if (/bucket|payload|mime|size/i.test(message)) {
                publishMessage.textContent = `Storage rejected the file: ${message}`;
            } else {
                publishMessage.textContent = message;
            }
        } finally {
            button.disabled = false;
        }
    });

    const vehicleList = document.querySelector('#adminVehicleList');
    const refreshVehiclesButton = document.querySelector('#refreshVehicles');

    const escapeAdminHtml = value => String(value ?? '').replace(/[&<>'"]/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    })[character]);

    async function loadAdminVehicles() {
        if (!supabase || !vehicleList) return;

        const { data, error } = await supabase
            .from('vehicles')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            vehicleList.innerHTML = `<p class="form-message">Could not load vehicles: ${escapeAdminHtml(error.message)}</p>`;
            return;
        }

        if (!data?.length) {
            vehicleList.innerHTML = '<p class="form-message">No vehicles published yet.</p>';
            return;
        }

        vehicleList.innerHTML = data.map(vehicle => {
            const media = Array.isArray(vehicle.media) ? vehicle.media : [];
            const image = media.find(item => item.type?.startsWith('image'))?.url;

            return `
          <article class="admin-vehicle" data-vehicle-id="${vehicle.id}">
            ${image
                    ? `<img src="${escapeAdminHtml(image)}" alt="${escapeAdminHtml(vehicle.name)}" />`
                    : '<div class="admin-vehicle-placeholder"><i data-lucide="car-front"></i></div>'}
            <div class="admin-vehicle-info">
              <p>${escapeAdminHtml(vehicle.category || 'Vehicle')}</p>
              <h3>${escapeAdminHtml(vehicle.name)}</h3>
              <strong>${escapeAdminHtml(vehicle.price ? `GHS ${Number(vehicle.price).toLocaleString('en-GH')}` : 'Price on request')}</strong>
            </div>
            <button class="delete-vehicle" type="button" data-delete-id="${vehicle.id}" data-vehicle-name="${escapeAdminHtml(vehicle.name)}">
              <i data-lucide="trash-2"></i><span>Delete</span>
            </button>
          </article>`;
        }).join('');

        lucide.createIcons();
    }

    async function deleteVehicle(button) {
        const id = button.dataset.deleteId;
        const name = button.dataset.vehicleName || 'this vehicle';
        if (!id || !window.confirm(`Delete ${name}? This cannot be undone.`)) return;

        button.disabled = true;

        try {
            const { data: vehicle, error: fetchError } = await supabase
                .from('vehicles')
                .select('media')
                .eq('id', id)
                .single();
            if (fetchError) throw fetchError;

            const media = Array.isArray(vehicle.media) ? vehicle.media : [];
            const storagePaths = media.map(item => {
                const marker = `/object/public/${config.storageBucket}/`;
                const index = String(item.url || '').indexOf(marker);
                return index >= 0 ? decodeURIComponent(String(item.url).slice(index + marker.length)) : null;
            }).filter(Boolean);

            if (storagePaths.length) {
                const { error: storageError } = await supabase.storage
                    .from(config.storageBucket)
                    .remove(storagePaths);
                if (storageError) throw storageError;
            }

            const { error: deleteError } = await supabase
                .from('vehicles')
                .delete()
                .eq('id', id);
            if (deleteError) throw deleteError;

            await loadAdminVehicles();
        } catch (error) {
            button.disabled = false;
            vehicleList.insertAdjacentHTML('afterbegin', `<p class="form-message">Could not delete vehicle: ${escapeAdminHtml(error.message || error)}</p>`);
        }
    }

    refreshVehiclesButton?.addEventListener('click', loadAdminVehicles);
    vehicleList?.addEventListener('click', event => {
        const button = event.target.closest('[data-delete-id]');
        if (button) deleteVehicle(button);
    });

    if (supabase) {
        supabase.auth.onAuthStateChange((_event, session) => {
            if (session) loadAdminVehicles();
        });
    }
})();