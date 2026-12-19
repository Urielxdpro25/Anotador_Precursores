const STORAGE_KEY = "anotador-precursores-registros";
const message = document.getElementById("mensaje");
const numberFormat = new Intl.NumberFormat("es", { maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat("es", { dateStyle: "medium" });

let storageAvailable = true;
let records = { activities: [], revisits: [], courses: [] };

function showMessage(text, isError) {
    message.textContent = text;
    message.dataset.error = isError ? "true" : "false";
}

function loadRecords() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (!saved) return;

        const parsed = JSON.parse(saved);
        if (
            !parsed ||
            !Array.isArray(parsed.activities) ||
            !Array.isArray(parsed.revisits) ||
            !Array.isArray(parsed.courses)
        ) {
            throw new Error("El formato de los registros guardados no es válido.");
        }

        records = parsed;
    } catch (error) {
        storageAvailable = false;
        console.error("No se pudieron cargar los registros guardados.", error);
        showMessage("No se pudieron cargar los datos guardados. Los cambios de esta sesión no se conservarán.", true);
    }
}

function saveRecords() {
    if (!storageAvailable) return;

    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch (error) {
        storageAvailable = false;
        console.error("No se pudieron guardar los registros.", error);
        showMessage("No se pudieron guardar los cambios en este dispositivo.", true);
    }
}

function formattedDate(value) {
    if (!value) return "";
    const date = new Date(value + "T00:00:00");
    return Number.isNaN(date.getTime()) ? value : dateFormat.format(date);
}

function addCell(row, value) {
    const cell = document.createElement("td");
    cell.textContent = value == null ? "" : String(value);
    row.appendChild(cell);
}

function renderTable(bodyId, collectionName, items, columns) {
    const body = document.getElementById(bodyId);
    body.replaceChildren();

    if (items.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = columns.length + 1;
        cell.className = "empty-row";
        cell.textContent = "Todavía no hay registros.";
        row.appendChild(cell);
        body.appendChild(row);
        return;
    }

    items.forEach((item, index) => {
        const row = document.createElement("tr");
        columns.forEach(column => addCell(row, column(item)));

        const actions = document.createElement("td");
        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "delete-button";
        removeButton.dataset.collection = collectionName;
        removeButton.dataset.index = String(index);
        removeButton.setAttribute("aria-label", "Eliminar registro");
        removeButton.textContent = "Eliminar";
        actions.appendChild(removeButton);
        row.appendChild(actions);
        body.appendChild(row);
    });
}

function render() {
    const totalHours = records.activities.reduce((total, activity) => total + Number(activity.hours), 0);
    document.getElementById("horas-totales").textContent = numberFormat.format(totalHours);
    document.getElementById("revisitas-totales").textContent = numberFormat.format(records.revisits.length);
    document.getElementById("cursos-totales").textContent = numberFormat.format(records.courses.length);

    renderTable("lista-actividad", "activities", records.activities, [
        activity => formattedDate(activity.date),
        activity => numberFormat.format(Number(activity.hours)),
        activity => activity.description
    ]);
    renderTable("lista-revisitas", "revisits", records.revisits, [
        revisit => revisit.name,
        revisit => revisit.address,
        revisit => revisit.topic
    ]);
    renderTable("lista-cursos", "courses", records.courses, [
        course => course.name,
        course => course.address,
        course => course.topic,
        course => formattedDate(course.nextMeeting)
    ]);
}

function formValues(form) {
    return Object.fromEntries(new FormData(form).entries());
}

let hora = 0;
let minuto = 0;

function dosDigitos(valor) {
    return String(valor).padStart(2, "0");
}

function actualizarTiempo() {
    document.getElementById("horaAnterior").textContent = dosDigitos((hora + 23) % 24);
    document.getElementById("horaActual").textContent = dosDigitos(hora);
    document.getElementById("horaSiguiente").textContent = dosDigitos((hora + 1) % 24);

    document.getElementById("minutoAnterior").textContent = dosDigitos((minuto + 55) % 60);
    document.getElementById("minutoActual").textContent = dosDigitos(minuto);
    document.getElementById("minutoSiguiente").textContent = dosDigitos((minuto + 5) % 60);

    const horasDecimales = hora + minuto / 60;
    document.getElementById("horas").value = horasDecimales.toFixed(4);
    document.getElementById("duracion-seleccionada").textContent =
        `Duración: ${hora} h ${dosDigitos(minuto)} min`;
}

function cambiarHora(valor) {
    hora = (hora + valor + 24) % 24;
    actualizarTiempo();
}

function cambiarMinuto(valor) {
    minuto = (minuto + valor * 5 + 60) % 60;
    actualizarTiempo();
}

document.getElementById("form-actividad").addEventListener("submit", event => {
    event.preventDefault();
    const values = formValues(event.currentTarget);
    const hours = Number(values.horas);
    if (!Number.isFinite(hours) || hours <= 0) {
        showMessage("Selecciona al menos 5 minutos de actividad.", true);
        return;
    }

    records.activities.push({
        date: values.fecha,
        hours,
        description: values.descripcion.trim()
    });
    saveRecords();
    render();
    event.currentTarget.reset();
    hora = 0;
    minuto = 0;
    actualizarTiempo();
    showMessage("Actividad guardada.", false);
});

document.getElementById("form-revisita").addEventListener("submit", event => {
    event.preventDefault();
    const values = formValues(event.currentTarget);
    records.revisits.push({
        name: values.nombre.trim(),
        address: values.direccion.trim(),
        topic: values.tema.trim()
    });
    saveRecords();
    render();
    event.currentTarget.reset();
    showMessage("Revisita guardada.", false);
});

document.getElementById("form-curso").addEventListener("submit", event => {
    event.preventDefault();
    const values = formValues(event.currentTarget);
    records.courses.push({
        name: values.nombre.trim(),
        address: values.direccion.trim(),
        topic: values.tema.trim(),
        nextMeeting: values.proxima_reunion
    });
    saveRecords();
    render();
    event.currentTarget.reset();
    showMessage("Curso guardado.", false);
});

document.addEventListener("click", event => {
    const button = event.target.closest("button[data-collection]");
    if (!button) return;

    const collection = records[button.dataset.collection];
    const index = Number(button.dataset.index);
    if (!Array.isArray(collection) || !Number.isInteger(index) || index < 0 || index >= collection.length) return;

    collection.splice(index, 1);
    saveRecords();
    render();
    showMessage("Registro eliminado.", false);
});

document.getElementById("exportar").addEventListener("click", async () => {
    const report = [
        "Informe de actividad",
        "Horas: " + document.getElementById("horas-totales").textContent,
        "Revisitas: " + document.getElementById("revisitas-totales").textContent,
        "Cursos: " + document.getElementById("cursos-totales").textContent
    ].join("\n");

    if (typeof navigator.share === "function") {
        try {
            await navigator.share({ title: "Informe de actividad", text: report });
            showMessage("Informe compartido.", false);
        } catch (error) {
            if (error.name !== "AbortError") {
                console.error("No se pudo compartir el informe.", error);
                showMessage("No se pudo compartir el informe.", true);
            }
        }
        return;
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        try {
            await navigator.clipboard.writeText(report);
            showMessage("Informe copiado. Ya puedes pegarlo donde quieras.", false);
        } catch (error) {
            console.error("No se pudo copiar el informe.", error);
            showMessage("No se pudo copiar el informe. " + report.replace(/\n/g, " · "), true);
        }
        return;
    }

    window.prompt("Copia el informe (solo contiene las cantidades):", report);
});

loadRecords();
render();
actualizarTiempo();