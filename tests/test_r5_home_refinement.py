import re
import unittest
from pathlib import Path
from html.parser import HTMLParser

ROOT=Path(__file__).resolve().parents[1]
PRODUCTS=("Global Trust Index API","European Intelligence API","Trust Evaluation Engine API")
class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids=[]
        self.hrefs=[]
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        if "id" in attrs:self.ids.append(attrs["id"])
        if tag=="a" and "href" in attrs:self.hrefs.append(attrs["href"])

class HomeRefinement(unittest.TestCase):
    def test_bilingual_homepage_hierarchy_and_disclosure(self):
        for suffix,headline,example in (("","An approved AI tool can change.","Illustrative example"),("-fr","Un outil d’IA approuvé peut changer.","Exemple illustratif")):
            source=(ROOT/f"index{suffix}.html").read_text()
            parser=Page();parser.feed(source)
            expected=["product","trust-evaluation-example","gti-global-discovery","developer-resources","enterprise-access"]
            self.assertEqual([x for x in parser.ids if x in expected],expected)
            self.assertIn(f"<h1>{headline}</h1>",source)
            self.assertIn(example,source)
            self.assertEqual(source.count('href="free-scanner'+suffix+'.html"'),1)
            self.assertIn(f'href="docs/commercial-apis{suffix}.html"',source)
            self.assertIn(f'href="/docs/access{suffix}.html"',source)
            self.assertEqual(source.count("mailto:vincent@dunavryn.com"),1)
            self.assertNotIn("17 production operations",source)
            self.assertNotIn("17 opérations en production",source)
            for product in PRODUCTS:
                self.assertEqual(source.count("<h3>"+product+"</h3>"),1)
            self.assertEqual(len(parser.ids),len(set(parser.ids)))
            for key in ("web_records_processed","mcp_declarations","mcp_tool_listings"):
                self.assertRegex(source,rf"<!--metric:{key}:integer-->[^<]+<!--/metric-->")
    def test_compact_discovery_callout_and_non_intrusive_positioning(self):
        for suffix,action,claim in (
            ("", "Check with DUNAVRYN", "without being intrusive — we do not need to execute the tools being assessed."),
            ("-fr", "Vérifier avec DUNAVRYN", "sans être intrusifs — nous n’avons pas besoin d’exécuter les outils évalués."),
        ):
            source = (ROOT/f"index{suffix}.html").read_text()
            self.assertIn(claim, source)
            self.assertEqual(source.count('id="r5-discovery-callout"'), 1)
            callout = source.split('id="r5-discovery-callout"',1)[1].split('</aside>',1)[0]
            self.assertRegex(callout, r'<!--metric:web_records_processed:billion-->[^<]+<!--/metric-->')
            self.assertRegex(callout, r'<!--metric:mcp_declarations:integer-->[^<]+<!--/metric-->')
            self.assertRegex(callout, r'<!--metric:checkpoint_date:date-->[^<]+<!--/metric-->')
            self.assertIn(action, callout)
            self.assertIn('class="r5-trust-check"', callout)
            self.assertIn('src="assets/ai-trust-shield.webp"', callout)
            self.assertTrue((ROOT/"assets/ai-trust-shield.webp").is_file())
            headline = "Sachez quand les outils d’IA auxquels vous faites confiance deviennent un risque pour votre sécurité." if suffix else "Know when the AI tools you trust become a security risk."
            self.assertIn(headline, callout)
            self.assertIn(f'href="global-trust-index{suffix}.html"', callout)
            self.assertEqual(callout.count('href='), 1)
            self.assertIn('DUNAVRYN MCP RADAR',callout)
            self.assertLess(source.index('id="r5-discovery-callout"'), source.index('id="product"'))

    def test_retained_cyber_collector_and_animated_integration(self):
        for suffix in ("","-fr"):
            source=(ROOT/f"index{suffix}.html").read_text()
            parser=Page();parser.feed(source)
            self.assertEqual(len(parser.ids),len(set(parser.ids)))
            collector=source.split('id="cyber-intelligence-collector"',1)[1].split('</section>',1)[0]
            for url in ("https://osv.dev/","https://nvd.nist.gov/","https://www.cisa.gov/known-exploited-vulnerabilities-catalog","https://www.first.org/epss/","https://attack.mitre.org/","https://www.cert.ssi.gouv.fr/","https://cert.europa.eu/","https://euvd.enisa.europa.eu/","https://www.circl.lu/"):
                self.assertIn(f'href="{url}"',collector)
            self.assertIn(f'href="observatory{suffix}.html"',collector)
            self.assertIn("90 jours" if suffix else "90 days",collector)
            self.assertIn("ni approuvé ni certifié" if suffix else "not endorsed or certified",collector)
            self.assertLess(source.index('id="cyber-intelligence-collector"'),source.index('id="developer-resources"'))
            diagram=source.split('class="forest connected-intelligence"',1)[1].split('</section>',1)[0]
            self.assertEqual(diagram.count('class="signal"'),7)
            self.assertIn('data-pause="Pause"',diagram)
            self.assertIn('data-play="Reprendre"' if suffix else 'data-play="Resume"',diagram)
            self.assertIn("Architecture conceptuelle" if suffix else "Conceptual architecture",diagram)
            self.assertIn('assets/visual-connected.js',source)
            self.assertLess(source.index('id="enterprise-access"'),source.index('class="forest connected-intelligence"'))

    def test_homepage_footer_not_augmented_by_shared_navigation(self):
        navigation=(ROOT/"assets/navigation.js").read_text()
        self.assertIn("if(foot&&!document.body.hasAttribute('data-r5-home')){",navigation)
        for suffix in ("","-fr"):
            self.assertIn(f'href="ats-signal{suffix}.html">MCP RADAR', (ROOT/f"index{suffix}.html").read_text())
    def test_blended_art_bilingual_and_scoped(self):
        for suffix in ("","-fr"):
            source=(ROOT/f"index{suffix}.html").read_text()
            names=("r5-home-shield.webp", f"r5-home-evaluation{suffix}.webp", "r5-home-global-intelligence.webp")
            for name in names:
                self.assertEqual(source.count(f'src="assets/{name}"'),1)
                self.assertTrue((ROOT/"assets"/name).is_file())
            self.assertEqual(source.count('class="r5-art'),3)
        css=(ROOT/"assets/r5-home-refinement.css").read_text()
        self.assertIn("mask-composite:intersect",css)
        self.assertIn("body[data-r5-home] .r5-visual-row",css)

    def test_r5_static_signin_links_follow_existing_gateway_environment(self):
        # Presentation links only: the existing gateway performs the environment rewrite.
        from test_sandbox_gateway import config
        for suffix in ("", "-fr"):
            for stem in ("index", "developers"):
                source=(ROOT/f"{stem}{suffix}.html").read_text()
                self.assertEqual(source.count('class="signin-menu"'),1)
                for mode in ("dev", "production"):
                    rules=config(mode)
                    header=rules.render_html(source).split("<header>",1)[1].split("</header>",1)[0]
                    self.assertIn(f'href="{rules.developers}/"',header)
                    self.assertIn(f'href="{rules.customers}/"',header)
                    if mode == "dev":
                        self.assertNotIn('href="https://developers.dunavryn.com/',header)
                        self.assertNotIn('href="https://customers.dunavryn.com/',header)

    def test_developer_catalogue_preserved(self):
        for suffix in ("","-fr"):
            source=(ROOT/f"developers{suffix}.html").read_text()
            for product in PRODUCTS:self.assertIn(product,source)
            self.assertIn('id="api-families"',source)
            self.assertIn("r5-developer-tools.js",source)
            for anchor in ("global-trust-index-api","european-intelligence-api","trust-evaluation-engine-api"):
                self.assertIn(f"docs/commercial-apis{suffix}.html#{anchor}",source)

if __name__=="__main__":
    unittest.main()
