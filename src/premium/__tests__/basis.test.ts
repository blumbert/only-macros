import { basisLine, siteName } from '../basis';
import { EXAMPLE_REPORT } from '../example';

const at = (url: string) => [{ title: 'Nutrition', url }];

test('names the site, without the parts nobody says', () => {
  expect(siteName('https://www.chipotle.com/nutrition-calculator')).toBe('chipotle.com');
  expect(siteName('http://m.benjerry.com?x=1')).toBe('benjerry.com');
  expect(siteName('https://Shop.Example.co.uk:443/a')).toBe('shop.example.co.uk');
  expect(siteName('not a link')).toBeNull();
});

test('published numbers name their site, and never a label', () => {
  expect(basisLine(EXAMPLE_REPORT)).toBe('From chipotle.com');
  expect(basisLine({ basis: 'product_label', sources: [] })).toBe('From published nutrition');
});

test('an estimate always says so, whatever it read', () => {
  expect(basisLine({ basis: 'similar_products', sources: at('https://a.com') })).toBe('Estimate: similar products');
  expect(basisLine({ basis: 'general_knowledge', sources: at('https://a.com') })).toBe('Estimate: typical values');
});
