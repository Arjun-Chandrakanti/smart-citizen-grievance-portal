import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const datasetPath = path.join(ROOT_DIR, 'server/ml/data/dataset.json');

const raw = fs.readFileSync(datasetPath, 'utf-8');
const dataset = JSON.parse(raw);

const newSamples = [
  // 1. Water Supply -> Water Supply
  {
    department: 'Water Supply',
    departmentId: '05c77502-3f3d-4cdd-9c80-4617add7021c',
    category: 'Water Supply',
    categoryId: '7ccddb40-017d-425d-a0f0-54b75e423c84',
    description: 'Water issue in our area.'
  },
  {
    department: 'Water Supply',
    departmentId: '05c77502-3f3d-4cdd-9c80-4617add7021c',
    category: 'Water Supply',
    categoryId: '7ccddb40-017d-425d-a0f0-54b75e423c84',
    description: 'There is a water problem in our locality.'
  },
  {
    department: 'Water Supply',
    departmentId: '05c77502-3f3d-4cdd-9c80-4617add7021c',
    category: 'Water Supply',
    categoryId: '7ccddb40-017d-425d-a0f0-54b75e423c84',
    description: 'We are facing water supply problems.'
  },
  {
    department: 'Water Supply',
    departmentId: '05c77502-3f3d-4cdd-9c80-4617add7021c',
    category: 'Water Supply',
    categoryId: '7ccddb40-017d-425d-a0f0-54b75e423c84',
    description: 'Water is not available in our area.'
  },
  {
    department: 'Water Supply',
    departmentId: '05c77502-3f3d-4cdd-9c80-4617add7021c',
    category: 'Water Supply',
    categoryId: '7ccddb40-017d-425d-a0f0-54b75e423c84',
    description: 'There has been no water supply for three days.'
  },
  {
    department: 'Water Supply',
    departmentId: '05c77502-3f3d-4cdd-9c80-4617add7021c',
    category: 'Water Supply',
    categoryId: '7ccddb40-017d-425d-a0f0-54b75e423c84',
    description: 'Water pipeline is leaking on the street.'
  },
  {
    department: 'Water Supply',
    departmentId: '05c77502-3f3d-4cdd-9c80-4617add7021c',
    category: 'Water Supply',
    categoryId: '7ccddb40-017d-425d-a0f0-54b75e423c84',
    description: 'Dirty and muddy water coming from our taps.'
  },
  {
    department: 'Water Supply',
    departmentId: '05c77502-3f3d-4cdd-9c80-4617add7021c',
    category: 'Water Supply',
    categoryId: '7ccddb40-017d-425d-a0f0-54b75e423c84',
    description: 'Very low tap water pressure in our houses.'
  },
  {
    department: 'Water Supply',
    departmentId: '05c77502-3f3d-4cdd-9c80-4617add7021c',
    category: 'Water Supply',
    categoryId: '7ccddb40-017d-425d-a0f0-54b75e423c84',
    description: 'Severe shortage of drinking water in our neighborhood.'
  },
  {
    department: 'Water Supply',
    departmentId: '05c77502-3f3d-4cdd-9c80-4617add7021c',
    category: 'Water Supply',
    categoryId: '7ccddb40-017d-425d-a0f0-54b75e423c84',
    description: 'Drinking water pipeline burst causing huge water wastage.'
  },

  // 2. Municipality -> Sanitation & Garbage
  {
    department: 'Municipality',
    departmentId: 'e29a0e87-41c6-4bab-ad6f-8c5ee629ac77',
    category: 'Sanitation & Garbage',
    categoryId: '786b09fc-2376-4881-b4bf-963f37c6d0e1',
    description: 'Garbage is not collected regularly.'
  },
  {
    department: 'Municipality',
    departmentId: 'e29a0e87-41c6-4bab-ad6f-8c5ee629ac77',
    category: 'Sanitation & Garbage',
    categoryId: '786b09fc-2376-4881-b4bf-963f37c6d0e1',
    description: 'Garbage is not being collected in our area.'
  },
  {
    department: 'Municipality',
    departmentId: 'e29a0e87-41c6-4bab-ad6f-8c5ee629ac77',
    category: 'Sanitation & Garbage',
    categoryId: '786b09fc-2376-4881-b4bf-963f37c6d0e1',
    description: 'Solid waste and trash piling up on roadside.'
  },
  {
    department: 'Municipality',
    departmentId: 'e29a0e87-41c6-4bab-ad6f-8c5ee629ac77',
    category: 'Sanitation & Garbage',
    categoryId: '786b09fc-2376-4881-b4bf-963f37c6d0e1',
    description: 'Municipal dustbins are overflowing and emitting foul smell.'
  },
  {
    department: 'Municipality',
    departmentId: 'e29a0e87-41c6-4bab-ad6f-8c5ee629ac77',
    category: 'Sanitation & Garbage',
    categoryId: '786b09fc-2376-4881-b4bf-963f37c6d0e1',
    description: 'Trash collection vehicle has not visited our street for a week.'
  },
  {
    department: 'Municipality',
    departmentId: 'e29a0e87-41c6-4bab-ad6f-8c5ee629ac77',
    category: 'Sanitation & Garbage',
    categoryId: '786b09fc-2376-4881-b4bf-963f37c6d0e1',
    description: 'Waste dump attracting stray dogs and spreading infection.'
  },

  // 3. Municipality -> Drainage
  {
    department: 'Municipality',
    departmentId: 'e29a0e87-41c6-4bab-ad6f-8c5ee629ac77',
    category: 'Drainage',
    categoryId: '3cdba29f-c284-49ad-bdbe-abe3babe7eee',
    description: 'Drainage is overflowing in our street.'
  },
  {
    department: 'Municipality',
    departmentId: 'e29a0e87-41c6-4bab-ad6f-8c5ee629ac77',
    category: 'Drainage',
    categoryId: '3cdba29f-c284-49ad-bdbe-abe3babe7eee',
    description: 'Open gutter is choked and sewage water entering houses.'
  },
  {
    department: 'Municipality',
    departmentId: 'e29a0e87-41c6-4bab-ad6f-8c5ee629ac77',
    category: 'Drainage',
    categoryId: '3cdba29f-c284-49ad-bdbe-abe3babe7eee',
    description: 'Drainage chamber clogged with plastic and silt.'
  },
  {
    department: 'Municipality',
    departmentId: 'e29a0e87-41c6-4bab-ad6f-8c5ee629ac77',
    category: 'Drainage',
    categoryId: '3cdba29f-c284-49ad-bdbe-abe3babe7eee',
    description: 'Broken drain cover causing foul smell and danger of accidents.'
  },
  {
    department: 'Municipality',
    departmentId: 'e29a0e87-41c6-4bab-ad6f-8c5ee629ac77',
    category: 'Drainage',
    categoryId: '3cdba29f-c284-49ad-bdbe-abe3babe7eee',
    description: 'Sewage line blockage causing dirty water stagnation on road.'
  },

  // 4. Electricity -> Street Lights
  {
    department: 'Electricity',
    departmentId: '6b314b18-851c-4cd0-8254-78d61c60a0ab',
    category: 'Street Lights',
    categoryId: '16d97a56-1b14-41fd-83f7-e831d523de0e',
    description: 'The street light is not working.'
  },
  {
    department: 'Electricity',
    departmentId: '6b314b18-851c-4cd0-8254-78d61c60a0ab',
    category: 'Street Lights',
    categoryId: '16d97a56-1b14-41fd-83f7-e831d523de0e',
    description: 'The street light near our school is not working.'
  },
  {
    department: 'Electricity',
    departmentId: '6b314b18-851c-4cd0-8254-78d61c60a0ab',
    category: 'Street Lights',
    categoryId: '16d97a56-1b14-41fd-83f7-e831d523de0e',
    description: 'Street light pole is damaged and lamp flickering continually.'
  },
  {
    department: 'Electricity',
    departmentId: '6b314b18-851c-4cd0-8254-78d61c60a0ab',
    category: 'Street Lights',
    categoryId: '16d97a56-1b14-41fd-83f7-e831d523de0e',
    description: 'Total darkness on our road because streetlights are off.'
  },
  {
    department: 'Electricity',
    departmentId: '6b314b18-851c-4cd0-8254-78d61c60a0ab',
    category: 'Street Lights',
    categoryId: '16d97a56-1b14-41fd-83f7-e831d523de0e',
    description: 'Broken streetlight fixture hanging dangerously from pole.'
  },
  {
    department: 'Electricity',
    departmentId: '6b314b18-851c-4cd0-8254-78d61c60a0ab',
    category: 'Street Lights',
    categoryId: '16d97a56-1b14-41fd-83f7-e831d523de0e',
    description: 'Electric wire sparking from street light transformer.'
  },

  // 5. Public Works -> Roads & Potholes
  {
    department: 'Public Works',
    departmentId: 'cebc60c3-29ac-4efb-997f-ce4c58b810ec',
    category: 'Roads & Potholes',
    categoryId: 'e80c247b-fd31-4a78-85a4-d4c8c5d8594d',
    description: 'The road is badly damaged.'
  },
  {
    department: 'Public Works',
    departmentId: 'cebc60c3-29ac-4efb-997f-ce4c58b810ec',
    category: 'Roads & Potholes',
    categoryId: 'e80c247b-fd31-4a78-85a4-d4c8c5d8594d',
    description: 'A pothole on the main road needs repair.'
  },
  {
    department: 'Public Works',
    departmentId: 'cebc60c3-29ac-4efb-997f-ce4c58b810ec',
    category: 'Roads & Potholes',
    categoryId: 'e80c247b-fd31-4a78-85a4-d4c8c5d8594d',
    description: 'Multiple deep potholes on the street causing vehicular accidents.'
  },
  {
    department: 'Public Works',
    departmentId: 'cebc60c3-29ac-4efb-997f-ce4c58b810ec',
    category: 'Roads & Potholes',
    categoryId: 'e80c247b-fd31-4a78-85a4-d4c8c5d8594d',
    description: 'Road tar and asphalt completely worn out.'
  },
  {
    department: 'Public Works',
    departmentId: 'cebc60c3-29ac-4efb-997f-ce4c58b810ec',
    category: 'Roads & Potholes',
    categoryId: 'e80c247b-fd31-4a78-85a4-d4c8c5d8594d',
    description: 'Footpath pavement broken near bus stop creating hazard.'
  },
  {
    department: 'Public Works',
    departmentId: 'cebc60c3-29ac-4efb-997f-ce4c58b810ec',
    category: 'Roads & Potholes',
    categoryId: 'e80c247b-fd31-4a78-85a4-d4c8c5d8594d',
    description: 'Dangerous road cave-in and trench left open after construction.'
  },

  // 6. Education -> School Infrastructure & Facilities
  {
    department: 'Education',
    departmentId: 'b0a4213a-7034-41c1-8939-0df867d586c6',
    category: 'School Infrastructure & Facilities',
    categoryId: '2a111abe-efba-4506-ae82-7abc39664b1b',
    description: 'The school toilet is damaged.'
  },
  {
    department: 'Education',
    departmentId: 'b0a4213a-7034-41c1-8939-0df867d586c6',
    category: 'School Infrastructure & Facilities',
    categoryId: '2a111abe-efba-4506-ae82-7abc39664b1b',
    description: 'The school toilet is damaged and unusable for students.'
  },
  {
    department: 'Education',
    departmentId: 'b0a4213a-7034-41c1-8939-0df867d586c6',
    category: 'School Infrastructure & Facilities',
    categoryId: '2a111abe-efba-4506-ae82-7abc39664b1b',
    description: 'Classroom ceiling leaking during rains in government school.'
  },
  {
    department: 'Education',
    departmentId: 'b0a4213a-7034-41c1-8939-0df867d586c6',
    category: 'School Infrastructure & Facilities',
    categoryId: '2a111abe-efba-4506-ae82-7abc39664b1b',
    description: 'School desks and benches broken in classrooms.'
  },
  {
    department: 'Education',
    departmentId: 'b0a4213a-7034-41c1-8939-0df867d586c6',
    category: 'School Infrastructure & Facilities',
    categoryId: '2a111abe-efba-4506-ae82-7abc39664b1b',
    description: 'Government school boundary wall cracked and leaning dangerously.'
  },
  {
    department: 'Education',
    departmentId: 'b0a4213a-7034-41c1-8939-0df867d586c6',
    category: 'School Infrastructure & Facilities',
    categoryId: '2a111abe-efba-4506-ae82-7abc39664b1b',
    description: 'No electricity and ceiling fans broken in school classrooms.'
  },

  // 7. Education -> Midday Meal & Drinking Water in Schools
  {
    department: 'Education',
    departmentId: 'b0a4213a-7034-41c1-8939-0df867d586c6',
    category: 'Midday Meal & Drinking Water in Schools',
    categoryId: 'b48d75ac-58fe-4361-932c-716fe7f0f2ed',
    description: 'School drinking water filter is broken.'
  },
  {
    department: 'Education',
    departmentId: 'b0a4213a-7034-41c1-8939-0df867d586c6',
    category: 'Midday Meal & Drinking Water in Schools',
    categoryId: 'b48d75ac-58fe-4361-932c-716fe7f0f2ed',
    description: 'Midday meal food is spoiled and unhygienic for school children.'
  },
  {
    department: 'Education',
    departmentId: 'b0a4213a-7034-41c1-8939-0df867d586c6',
    category: 'Midday Meal & Drinking Water in Schools',
    categoryId: 'b48d75ac-58fe-4361-932c-716fe7f0f2ed',
    description: 'No clean drinking water available for students in primary school.'
  },
  {
    department: 'Education',
    departmentId: 'b0a4213a-7034-41c1-8939-0df867d586c6',
    category: 'Midday Meal & Drinking Water in Schools',
    categoryId: 'b48d75ac-58fe-4361-932c-716fe7f0f2ed',
    description: 'Midday meal food quality is very bad causing stomach pain.'
  },
  {
    department: 'Education',
    departmentId: 'b0a4213a-7034-41c1-8939-0df867d586c6',
    category: 'Midday Meal & Drinking Water in Schools',
    categoryId: 'b48d75ac-58fe-4361-932c-716fe7f0f2ed',
    description: 'Drinking water tank in school is contaminated with algae.'
  }
];

// Append new samples with unique IDs
let idCounter = 1000;
const enriched = [...dataset];

for (const sample of newSamples) {
  // Avoid exact duplicates
  const exists = enriched.some(s => s.description.toLowerCase().trim() === sample.description.toLowerCase().trim());
  if (!exists) {
    enriched.push({
      id: `train-${idCounter++}`,
      department: sample.department,
      departmentId: sample.departmentId,
      category: sample.category,
      categoryId: sample.categoryId,
      description: sample.description
    });
  }
}

fs.writeFileSync(datasetPath, JSON.stringify(enriched, null, 2), 'utf-8');
console.log(`Updated dataset.json: ${dataset.length} -> ${enriched.length} samples.`);
