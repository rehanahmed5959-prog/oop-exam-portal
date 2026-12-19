// Loads the curated question bank (plain JS data, version-controlled).
import abstractTemplatesOps from './questions/prog-abstract-templates-operators.js';
import memoryExceptionsEncap from './questions/prog-memory-exceptions-encapsulation.js';
import polymorphismMixed from './questions/prog-polymorphism-mixed.js';
import conceptual from './questions/theory-concepts.js';
import outputs from './questions/output-prediction.js';
import design from './questions/theory-design.js';
import gapFill from './questions/gap-fill.js';
import syllabusGaps from './questions/syllabus-gaps.js';

export const CURATED = [...abstractTemplatesOps, ...memoryExceptionsEncap, ...polymorphismMixed, ...conceptual, ...outputs, ...design, ...gapFill, ...syllabusGaps];
