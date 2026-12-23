import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aiKnowledgeBase,
  geologicalProjects,
  researchMatchTopics,
  scientificPublications,
} from '../data/portfolioData';
import {
  computeEruptionState,
  computeHydroTowerLevel,
  computeOilConsumptionLevel,
  computeOilStageTankLevel,
  computeTerrainHeight,
  filterProjects,
  filterPublications,
  generateBibTeX,
  getWeatherPhysicsSpec,
  matchResearchTopic,
  queryLocalKnowledgeBase,
  validateContactForm,
} from './portfolioLogic';

test('filterProjects filters by category and Uzbek keyword query', () => {
  const all = filterProjects(geologicalProjects, 'Barchasi', '');
  assert.equal(all.length, geologicalProjects.length);

  const geo = filterProjects(geologicalProjects, 'Geotermiya va Vulqonologiya', '');
  assert.ok(geo.length >= 2);
  assert.ok(geo.every((p) => p.category === 'Geotermiya va Vulqonologiya'));

  const chatqol = filterProjects(geologicalProjects, 'Barchasi', 'Chatqol');
  assert.equal(chatqol.length, 1);
  assert.equal(chatqol[0].code, 'GT-2021-TQ');
});

test('filterPublications filters by type, year range, and search query', () => {
  const monographs = filterPublications(scientificPublications, 'Monografiya', 'Barchasi', '');
  assert.equal(monographs.length, 2);

  const recent = filterPublications(scientificPublications, 'Barchasi', '2020+', '');
  assert.ok(recent.every((p) => p.year >= 2020));

  const gubkin = filterPublications(scientificPublications, 'Barchasi', 'Barchasi', 'Gubkin');
  assert.equal(gubkin.length, 1);
  assert.equal(gubkin[0].year, 2016);
});

test('matchResearchTopic returns top relevant projects and publications', () => {
  const geothermalTopic = researchMatchTopics.find((t) => t.id === 'geothermal-volcanic');
  assert.ok(geothermalTopic);

  const result = matchResearchTopic(geothermalTopic, geologicalProjects, scientificPublications);
  assert.ok(result.matchedProjects.length > 0);
  assert.equal(result.matchedProjects[0].category, 'Geotermiya va Vulqonologiya');
  assert.ok(result.matchedPublications.length > 0);
});

test('generateBibTeX formats valid BibTeX entry', () => {
  const bib = generateBibTeX(scientificPublications[0]);
  assert.match(bib, /^@book\{alimov2024markaziy,/);
  assert.match(bib, /year\s+=\s+\{2024\}/);
  assert.match(bib, /doi\s+=\s+\{10\.5281\/zenodo\.1094821\}/);
});

test('queryLocalKnowledgeBase retrieves relevant Uzbek knowledge entry including oil and ecology', () => {
  const res = queryLocalKnowledgeBase('HYDROENGEO DM direktori sifatida nimalar qilingan?', aiKnowledgeBase);
  assert.match(res.matchedTitle, /HYDROENGEO/i);
  assert.match(res.answer, /2008–2021/);

  const oilEcoRes = queryLocalKnowledgeBase('Neft qazib olish va ekologik parda qanday ishlaydi?', aiKnowledgeBase);
  assert.match(oilEcoRes.matchedTitle, /Neft/i);
  assert.match(oilEcoRes.answer, /bio-parda/i);
});

test('computeTerrainHeight and computeOilConsumptionLevel stay bounded for 3D scene grounding', () => {
  const volcanoBase = computeTerrainHeight(-1.75, -0.45);
  const pumpjackPad = computeTerrainHeight(2.55, -0.85);
  assert.ok(volcanoBase > pumpjackPad);
  assert.ok(pumpjackPad >= 0);

  for (let t = 0; t <= 12; t += 0.5) {
    const level = computeOilConsumptionLevel(t, true);
    assert.ok(level >= 0.3 && level <= 0.9);
  }
});

test('computeEruptionState transitions from 3s countdown to eruption and cooling', () => {
  assert.equal(computeEruptionState(null).phase, 'idle');
  const c1 = computeEruptionState(0.2);
  assert.equal(c1.phase, 'countdown');
  assert.equal(c1.countdownSeconds, 3);

  const c2 = computeEruptionState(2.2);
  assert.equal(c2.phase, 'countdown');
  assert.equal(c2.countdownSeconds, 1);

  const erupt = computeEruptionState(4.5);
  assert.equal(erupt.phase, 'erupting');
  assert.equal(erupt.eruptionIntensity, 1);
  assert.ok(erupt.lavaFlowProgress > 0.3);
  assert.ok(erupt.lavaFlowExtent > 0.35);
  assert.equal(erupt.lavaHeat, 1);
  assert.ok(erupt.fountainIntensity > 0.8);

  const cool = computeEruptionState(12.0);
  assert.equal(cool.phase, 'cooling');
  assert.ok(cool.eruptionIntensity > 0 && cool.eruptionIntensity < 1);
  assert.equal(cool.lavaFlowExtent, 1);
  assert.ok(cool.lavaHeat > 0.1 && cool.lavaHeat < 0.9);

  assert.equal(computeEruptionState(16.0).phase, 'idle');
});

test('computeOilStageTankLevel and getWeatherPhysicsSpec return bounded physical parameters', () => {
  assert.equal(computeOilStageTankLevel(1, 2), 0.22);
  assert.ok(computeOilStageTankLevel(3, 1.5) > 0.4);
  assert.ok(computeOilStageTankLevel(4, 1.5) >= 0.3);

  assert.equal(computeHydroTowerLevel(1, 2), 0.12);
  assert.ok(computeHydroTowerLevel(3, 1.2) > 0.3);
  assert.ok(computeHydroTowerLevel(4, 1.2) >= 0.35);

  const rain = getWeatherPhysicsSpec('rain');
  assert.ok(rain.wetTarget === 1 && rain.infiltrationMultiplier > 1);
  const snow = getWeatherPhysicsSpec('snow');
  assert.ok(snow.snowTarget === 1 && snow.wetTarget < 0.3);
});

test('validateContactForm rejects invalid input and accepts valid submission', () => {
  assert.ok(
    validateContactForm({
      name: 'A',
      email: 'bad-email',
      organization: '',
      subject: 'Test',
      message: 'short',
    }) !== null,
  );

  assert.equal(
    validateContactForm({
      name: 'Dilshod Mamatov',
      email: 'dilshod@example.uz',
      organization: 'Toshkent Davlat Texnika Universiteti',
      subject: 'Ilmiy hamkorlik',
      message: 'Geotermal suvlar bo‘yicha qo‘shma tadqiqot taklifi.',
    }),
    null,
  );
});
