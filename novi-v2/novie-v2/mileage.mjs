export function calculateMileage(fields) {
  const values = {};
  for (const key of ['distance','fuel','price','start','end','trip','expected']) {
    const raw = String(fields[key] ?? '').trim();
    if (!raw) continue;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || (value === 0 && key !== 'start')) {
      throw new Error('Enter positive numbers. The starting odometer can be zero.');
    }
    values[key] = value;
  }
  const { fuel, price, start, end, trip, expected } = values;
  let { distance } = values;
  if (start !== undefined || end !== undefined) {
    if (start === undefined || end === undefined || end <= start) {
      throw new Error('Enter both odometer readings with the end higher than the start.');
    }
    distance = end - start;
  }
  if ((distance === undefined) !== (fuel === undefined)) throw new Error('Enter both distance and fuel used to measure mileage.');
  if (distance === undefined && trip === undefined) throw new Error('Enter a measured or planned trip.');
  const mileage = distance && distance / fuel;
  if (trip !== undefined && !(expected || mileage)) throw new Error('Enter expected mileage for the planned trip.');
  const result = {};
  if (mileage) {
    result.mileage = mileage;
    result.perHundred = 100 / mileage;
    if (price !== undefined) {
      result.fuelCost = price * fuel;
      result.costPerKm = result.fuelCost / distance;
    }
  }
  if (trip !== undefined) {
    result.tripFuel = trip / (expected || mileage);
    if (price !== undefined) result.tripCost = price * result.tripFuel;
  }
  if (Object.values(result).some(value => !Number.isFinite(value))) throw new Error('These numbers are out of range.');
  return result;
}

export function setupMileage() {
  const form = document.getElementById('mileageForm');
  const output = document.getElementById('mileageResult');
  const copy = document.getElementById('mileageCopy');
  const labels = {
    mileage: ['Mileage','km/L'], perHundred: ['Consumption','L/100 km'],
    fuelCost: ['Total fuel cost','₹'], costPerKm: ['Cost per km','₹'],
    tripFuel: ['Estimated trip fuel','L'], tripCost: ['Estimated trip cost','₹']
  };
  const format = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
  form.addEventListener('submit', event => {
    event.preventDefault();
    try {
      const result = calculateMileage(Object.fromEntries(new FormData(form)));
      output.textContent = Object.entries(result).map(([key,value]) => {
        const [title,unit] = labels[key];
        return title + ' — ' + (unit === '₹' ? '₹' + format.format(value) : format.format(value) + ' ' + unit);
      }).join('\n');
      copy.disabled = false;
    } catch (error) {
      copy.disabled = true;
      output.textContent = error.message;
    }
  });
  form.addEventListener('reset', () => { output.textContent = ''; copy.disabled = true; });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(output.textContent);
      copy.textContent = 'Copied';
    } catch { copy.textContent = 'Copy unavailable'; }
  });
}
