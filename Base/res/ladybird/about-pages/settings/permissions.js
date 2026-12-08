import { registerDialogDeepLink } from "./dialog-deep-link.js";

const siteSettings = document.querySelector("#site-settings");
const siteSettingsAdd = document.querySelector("#site-settings-add");
const siteSettingsClose = document.querySelector("#site-settings-close");
const siteSettingsList = document.querySelector("#site-settings-list");
const siteSettingsInput = document.querySelector("#site-settings-input");
const siteSettingsDecision = document.querySelector("#site-settings-decision");
const siteSettingsRemoveAll = document.querySelector("#site-settings-remove-all");
const siteSettingsTitle = document.querySelector("#site-settings-title");
const permissionsExport = document.querySelector("#permissions-export");
const permissionsImport = document.querySelector("#permissions-import");
const permissionsImportFile = document.querySelector("#permissions-import-file");
const permissionsTransferStatus = document.querySelector("#permissions-transfer-status");

const PERMISSION_POLICIES = [
    { value: "allow", label: "Allow" },
    { value: "block", label: "Block" },
];

const SITE_SETTINGS = {
    autoplay: {
        title: "Autoplay",
        policies: Array.from(document.querySelector("#autoplay-policy").options, option => ({
            value: option.value,
            label: option.textContent,
        })),
    },
    camera: { title: "Camera", policies: PERMISSION_POLICIES },
    geolocation: { title: "Location", policies: PERMISSION_POLICIES },
    microphone: { title: "Microphone", policies: PERMISSION_POLICIES },
    notifications: { title: "Notifications", policies: PERMISSION_POLICIES },
};

let SETTINGS = {};
let CURRENT_SETTING = null;

function loadSiteSettings(data) {
    if (!Object.hasOwn(data, "siteSettings")) {
        return;
    }

    SETTINGS = data.siteSettings;

    for (const setting of Object.keys(SITE_SETTINGS)) {
        const control = document.querySelector(`#${setting}-policy`);
        if (control.type === "checkbox") {
            control.checked = SETTINGS[setting].policy === "ask";
        } else {
            control.value = SETTINGS[setting].policy;
        }
    }

    if (siteSettings.open) {
        renderSiteSettings();
    }
}

function forciblyEnableSiteSettings(settings) {
    settings.forEach(setting => {
        const label = document.querySelector(`#${setting}-forcibly-enabled`);
        label.classList.remove("hidden");

        const controls = document.querySelector(`#${setting}-controls`);
        controls.classList.add("hidden");
    });
}

function populatePolicySelect(select, value) {
    const policies = SITE_SETTINGS[CURRENT_SETTING].policies;
    select.replaceChildren();

    for (const { value, label } of policies) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        select.appendChild(option);
    }

    if (value === "allow-once") {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = "Allow this time";
        select.appendChild(option);
    }

    select.value = value ?? policies[0].value;
}

function renderSiteSettings() {
    siteSettingsList.replaceChildren();

    // A deep link can open the dialog before settings have loaded.
    const siteFilters = SETTINGS[CURRENT_SETTING]?.siteFilters ?? [];
    if (siteFilters.length === 0) {
        const placeholder = document.createElement("div");
        placeholder.className = "dialog-list-item-placeholder";
        placeholder.textContent = "No sites added";
        siteSettingsList.appendChild(placeholder);
    }

    siteFilters.forEach(site => {
        const siteFilter = site.filter;
        const filter = document.createElement("span");
        filter.className = "dialog-list-item-label";
        filter.textContent = siteFilter;

        const select = document.createElement("select");
        select.setAttribute("aria-label", `Policy for ${siteFilter}`);
        populatePolicySelect(select, site.policy);
        select.addEventListener("change", () => {
            ladybird.sendMessage("addSiteSettingFilter", {
                setting: CURRENT_SETTING,
                filter: siteFilter,
                policy: select.value,
            });
        });

        const remove = document.createElement("button");
        remove.className = "dialog-button";
        remove.title = `Remove ${siteFilter}`;
        remove.innerHTML =
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" /></svg>';
        remove.addEventListener("click", () => {
            ladybird.sendMessage("removeSiteSettingFilter", {
                setting: CURRENT_SETTING,
                filter: siteFilter,
            });
        });

        const item = document.createElement("div");
        item.className = "dialog-list-item";
        item.dataset.filter = siteFilter;
        item.appendChild(filter);
        item.appendChild(select);
        item.appendChild(remove);

        siteSettingsList.appendChild(item);
    });
}

function showSiteSettings(setting) {
    if (CURRENT_SETTING !== setting) {
        siteSettingsInput.value = "";
        siteSettingsInput.setCustomValidity("");
    }

    const selectedPolicy = CURRENT_SETTING === setting ? siteSettingsDecision.value : undefined;
    CURRENT_SETTING = setting;

    siteSettingsTitle.innerText = SITE_SETTINGS[setting].title;
    populatePolicySelect(siteSettingsDecision, selectedPolicy);
    renderSiteSettings();

    setTimeout(() => siteSettingsInput.focus());
}

function addSiteSettingFilter() {
    let filter = ensureURLHasScheme(siteSettingsInput.value);
    if (!filter) {
        return;
    }

    const url = URL.parse(filter);
    if (!url || url.origin === "null") {
        siteSettingsInput.setCustomValidity("Enter a site URL, such as https://example.com.");
        siteSettingsInput.reportValidity();
        return;
    }
    filter = url.origin;

    ladybird.sendMessage("addSiteSettingFilter", {
        setting: CURRENT_SETTING,
        filter,
        policy: siteSettingsDecision.value,
    });

    siteSettingsInput.classList.add("success");
    siteSettingsInput.value = "";

    setTimeout(() => {
        siteSettingsInput.classList.remove("success");
    }, 1000);

    setTimeout(() => siteSettingsInput.focus());
}

siteSettingsAdd.addEventListener("click", addSiteSettingFilter);

siteSettingsInput.addEventListener("input", () => {
    siteSettingsInput.setCustomValidity("");
});

siteSettingsInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        addSiteSettingFilter();
    }
});

siteSettingsClose.addEventListener("click", () => {
    siteSettings.close();
});

siteSettingsRemoveAll.addEventListener("click", () => {
    ladybird.sendMessage("removeAllSiteSettingFilters", { setting: CURRENT_SETTING });
});

function showTransferStatus(message) {
    permissionsTransferStatus.textContent = message;
    permissionsTransferStatus.classList.remove("hidden");
}

function validPoliciesForSetting(setting) {
    if (setting === "autoplay") {
        return new Set(SITE_SETTINGS.autoplay.policies.map(entry => entry.value));
    }
    return new Set(["ask", "block"]);
}

function validFilterPoliciesForSetting(setting) {
    return new Set(SITE_SETTINGS[setting].policies.map(entry => entry.value));
}

function exportPermissions() {
    const permissions = {};
    for (const setting of Object.keys(SITE_SETTINGS)) {
        const current = SETTINGS[setting];
        if (!current) {
            continue;
        }
        permissions[setting] = {
            policy: current.policy,
            siteFilters: (current.siteFilters ?? [])
                .filter(site => validFilterPoliciesForSetting(setting).has(site.policy))
                .map(site => ({
                    filter: site.filter,
                    policy: site.policy,
                })),
        };
    }

    const payload = JSON.stringify({ version: 1, permissions }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "ladybird-permissions.json";
    link.click();
    URL.revokeObjectURL(url);

    showTransferStatus("Permissions exported to ladybird-permissions.json.");
}

async function importPermissions(file) {
    try {
        const parsed = JSON.parse(await file.text());
        if (!parsed || typeof parsed !== "object" || !parsed.permissions || typeof parsed.permissions !== "object") {
            showTransferStatus("Could not import permissions: invalid JSON format.");
            return;
        }

        let importedCount = 0;
        for (const setting of Object.keys(SITE_SETTINGS)) {
            const entry = parsed.permissions[setting];
            if (!entry || typeof entry !== "object") {
                continue;
            }

            const validPolicies = validPoliciesForSetting(setting);
            if (typeof entry.policy === "string" && validPolicies.has(entry.policy)) {
                ladybird.sendMessage("setSiteSettingPolicy", {
                    setting,
                    policy: entry.policy,
                });
                importedCount++;
            }

            if (Array.isArray(entry.siteFilters)) {
                ladybird.sendMessage("removeAllSiteSettingFilters", { setting });
                const validFilterPolicies = validFilterPoliciesForSetting(setting);
                for (const site of entry.siteFilters) {
                    if (!site || typeof site.filter !== "string" || typeof site.policy !== "string") {
                        continue;
                    }
                    if (!validFilterPolicies.has(site.policy)) {
                        continue;
                    }
                    const url = URL.parse(site.filter);
                    if (!url || url.origin === "null") {
                        continue;
                    }
                    ladybird.sendMessage("addSiteSettingFilter", {
                        setting,
                        filter: url.origin,
                        policy: site.policy,
                    });
                }
            }
        }

        if (importedCount === 0) {
            showTransferStatus("No valid permission entries were found in the selected file.");
            return;
        }

        showTransferStatus("Permissions imported successfully.");
    } catch {
        showTransferStatus("Could not import permissions: failed to parse JSON file.");
    }
}

permissionsExport.addEventListener("click", exportPermissions);

permissionsImport.addEventListener("click", () => {
    permissionsImportFile.value = "";
    permissionsImportFile.click();
});

permissionsImportFile.addEventListener("change", () => {
    const file = permissionsImportFile.files?.[0];
    if (file) {
        importPermissions(file);
    }
});

for (const setting of Object.keys(SITE_SETTINGS)) {
    registerDialogDeepLink({
        hash: setting,
        tab: "permissions",
        dialog: siteSettings,
        onOpen: () => showSiteSettings(setting),
    });

    const control = document.querySelector(`#${setting}-policy`);
    control.addEventListener("change", () => {
        ladybird.sendMessage("setSiteSettingPolicy", {
            setting,
            policy: control.type === "checkbox" ? (control.checked ? "ask" : "block") : control.value,
        });
    });

    document.querySelector(`#${setting}-settings`).addEventListener("click", () => {
        location.hash = setting;
    });
}

document.addEventListener("WebUILoaded", () => {
    ladybird.sendMessage("loadForciblyEnabledSiteSettings");
});

document.addEventListener("WebUIMessage", event => {
    if (event.detail.name === "loadSettings") {
        loadSiteSettings(event.detail.data);
    } else if (event.detail.name === "forciblyEnableSiteSettings") {
        forciblyEnableSiteSettings(event.detail.data);
    } else if (event.detail.name === "loadFeatures") {
        for (const setting of Object.keys(SITE_SETTINGS)) {
            if (Object.hasOwn(event.detail.data, setting)) {
                document.querySelector(`#${setting}-policy`).disabled = event.detail.data[setting] !== true;
            }
        }
    }
});
