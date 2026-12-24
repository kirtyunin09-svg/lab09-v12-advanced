'use strict';

/* --- Исходные данные: этапы производственной линии и датчики --- */
const stages = [
    { stage: 'Подготовка', sensor: 'Температура', value: 21.5, status: 'ok', time: '09:00' },
    { stage: 'Подготовка', sensor: 'Давление', value: 100.2, status: 'ok', time: '09:02' },
    { stage: 'Сборка', sensor: 'Температура', value: 34.8, status: 'warning', time: '09:10' },
    { stage: 'Сборка', sensor: 'Вибрация', value: 4.2, status: 'error', time: '09:12' },
    { stage: 'Сборка', sensor: 'Давление', value: 99.1, status: 'ok', time: '09:15' },
    { stage: 'Проверка', sensor: 'Температура', value: 25.0, status: 'ok', time: '09:20' },
    { stage: 'Проверка', sensor: 'Вибрация', value: 2.1, status: 'ok', time: '09:22' },
    { stage: 'Упаковка', sensor: 'Температура', value: 22.3, status: 'ok', time: '09:30' }
];

/* --- reduce: вложенная группировка (этап → статус → список) --- */
const nested = stages.reduce((acc, item) => {
    if (!acc[item.stage]) {
        acc[item.stage] = {};
    }
    if (!acc[item.stage][item.status]) {
        acc[item.stage][item.status] = [];
    }
    acc[item.stage][item.status].push(item);
    return acc;
}, {});

const nestedLines = Object.entries(nested).map(([stage, statuses]) => {
    const parts = Object.entries(statuses).map(
        ([status, list]) => `${status}=${list.length}`
    );
    return `${stage}: ${parts.join(', ')}`;
});

/* --- Цепочки методов --- */
const errorAndWarningValues = stages
    .filter(s => s.status === 'error' || s.status === 'warning')
    .reduce((sum, s) => sum + s.value, 0);

const sortedSensorNames = [...new Set(stages.map(s => s.sensor))]
    .sort((a, b) => a.localeCompare(b, 'ru'))
    .join(', ');

/* --- Валидация данных (some / every) --- */
const isValidDataset = stages.every(s =>
    typeof s.value === 'number' &&
    !Number.isNaN(s.value) &&
    s.stage.length > 0
);

const hasCritical = stages.some(s => s.status === 'error');

/* --- Составной поиск: первое событие error после 09:10 --- */
const firstErrorAfter = stages.find(
    s => s.status === 'error' && s.time > '09:10'
);
const firstErrorAfterIndex = stages.findIndex(
    s => s.status === 'error' && s.time > '09:10'
);

/* --- CSV-обмен: массив объектов → CSV → массив объектов --- */
const csvHeader = 'stage,sensor,value,status,time';
const csvBody = stages
    .map(s => [s.stage, s.sensor, s.value, s.status, s.time].join(','))
    .join('\n');
const csvString = `${csvHeader}\n${csvBody}`;

const parsedFromCsv = csvString
    .split('\n')
    .slice(1)
    .map(line => {
        const [stage, sensor, value, status, time] = line.split(',');
        return { stage, sensor, value: Number(value), status, time };
    });

const csvRoundTripOk = parsedFromCsv.length === stages.length &&
    parsedFromCsv.every((row, i) =>
        row.stage === stages[i].stage &&
        row.sensor === stages[i].sensor &&
        row.value === stages[i].value
    );

/* --- Стабильность сортировки и граничные случаи --- */
const statusOrder = { error: 0, warning: 1, ok: 2 };

const stableSorted = [...stages].sort((a, b) => {
    const byStatus = statusOrder[a.status] - statusOrder[b.status];
    if (byStatus !== 0) {
        return byStatus;
    }
    return a.time.localeCompare(b.time);
});

const emptyArray = [];
const singleArray = [{ stage: 'X', sensor: 'Y', value: 1, status: 'ok', time: '00:00' }];

const emptyResult = emptyArray.reduce((sum, x) => sum + x.value, 0);
const singleMax = singleArray.reduce(
    (acc, x) => (x.value > acc.value ? x : acc),
    singleArray[0]
);

/* --- Вывод результатов --- */
renderList('nested-group-results', nestedLines);

renderList('chain-results', [
    `Сумма значений error/warning: ${errorAndWarningValues.toFixed(1)}`,
    `Уникальные датчики (map + sort + join): ${sortedSensorNames}`
]);

renderList('validation-results', [
    `Датасет валиден (every): ${isValidDataset}`,
    `Есть критические события (some): ${hasCritical}`
]);

renderList('find-results', [
    firstErrorAfter
        ? `Первая ошибка после 09:10: ${firstErrorAfter.time} — ${firstErrorAfter.stage}, ${firstErrorAfter.sensor}`
        : 'Не найдено',
    firstErrorAfterIndex !== -1
        ? `Индекс: ${firstErrorAfterIndex}`
        : 'Индекс: -1'
]);

renderList('csv-results', [
    `CSV-строка (${csvString.split('\n').length} строк, включая заголовок):`,
    ...csvString.split('\n').map(line => `  ${line}`),
    `Обратное преобразование корректно: ${csvRoundTripOk}`
]);

renderList('edge-results', [
    `Стабильная сортировка (error → warning → ok, затем время):`,
    ...stableSorted.map(s => `  ${s.time} | ${s.status} | ${s.stage} | ${s.sensor}`),
    `Пустой массив: reduce с начальным значением 0 = ${emptyResult}`,
    `Массив из одного элемента: максимум = ${singleMax.sensor} (${singleMax.value})`
]);

/* --- Утилита вывода --- */
function renderList(containerId, items) {
    const container = document.getElementById(containerId);
    items.forEach(text => {
        const li = document.createElement('li');
        li.className = 'panel__item';
        li.textContent = text;
        container.appendChild(li);
    });
}
