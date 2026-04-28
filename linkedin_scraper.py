import requests
from bs4 import BeautifulSoup
import json
import time
import logging
from random import uniform

# Configuração de logging para monitoramento técnico
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - [%(filename)s:%(lineno)d] - %(message)s'
)

class LinkedInContentScraper:
    """
    Especialista em extração de dados para curadoria de conteúdo.
    Focado em obter artigos técnicos para servirem de base para posts no LinkedIn.
    """
    
    def __init__(self, base_url="https://dev.to"):
        self.base_url = base_url
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
            'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7'
        })

    def fetch_page(self, page_number, retries=3):
        """
        Executa a requisição HTTP com tratamento de erros e retentativas.
        """
        url = f"{self.base_url}/t/javascript?page={page_number}" # Exemplo com tag javascript
        
        for attempt in range(retries):
            try:
                logging.info(f"Requisitando página {page_number} (Tentativa {attempt + 1})...")
                response = self.session.get(url, timeout=10)
                
                # Tratamento de status codes
                if response.status_code == 200:
                    return response.text
                elif response.status_code == 429:
                    wait_time = (attempt + 1) * 5
                    logging.warning(f"Rate limited (429). Aguardando {wait_time}s...")
                    time.sleep(wait_time)
                else:
                    logging.error(f"Erro HTTP {response.status_code} na página {page_number}")
                    break
                    
            except requests.exceptions.RequestException as e:
                logging.error(f"Erro de conexão: {e}")
                time.sleep(uniform(1, 3))
                
        return None

    def parse_content(self, html_content):
        """
        Extrai os dados estruturados usando BeautifulSoup.
        """
        if not html_content:
            return []

        soup = BeautifulSoup(html_content, 'html.parser')
        articles_data = []

        # Seletores baseados na estrutura atual do Dev.to (Crayons UI)
        # Nota: Seletores de scraping são voláteis e devem ser revisados periodicamente.
        articles = soup.select('div.crayons-story')

        for art in articles:
            try:
                title_tag = art.select_one('h2.crayons-story__title a')
                if not title_tag: continue

                title = title_tag.get_text(strip=True)
                link = self.base_url + title_tag['href']
                
                # Tenta extrair tags para categorias
                tags = [t.get_text(strip=True) for t in art.select('a.crayons-tag')]
                
                articles_data.append({
                    'id': hash(link),
                    'title': title,
                    'source_link': link,
                    'tags': tags,
                    'content_preview': f"Sugestão de post sobre: {title}. Confira os detalhes no link.",
                    'date_scraped': time.strftime("%Y-%m-%d %H:%M:%S")
                })
            except Exception as e:
                logging.debug(f"Falha ao processar elemento de artigo: {e}")
                continue

        return articles_data

    def run(self, max_pages=3, output_file="scraped_posts.json"):
        """
        Orquestra o processo de crawling e salvamento.
        """
        all_posts = []
        
        for p in range(1, max_pages + 1):
            html = self.fetch_page(p)
            if not html:
                logging.warning(f"Abortando paginação na página {p} devido a falhas consecutivas.")
                break
                
            posts = self.parse_content(html)
            if not posts:
                logging.info(f"Nenhum post adicional encontrado na página {p}.")
                break
                
            all_posts.extend(posts)
            logging.info(f"Página {p} processada. {len(posts)} itens extraídos.")
            
            # Polidez no scraping: delay randômico para evitar detecção
            time.sleep(uniform(1.5, 3.5))

        # Persistência dos dados
        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(all_posts, f, ensure_ascii=False, indent=4)
        
        logging.info(f"Scraping finalizado. Total de {len(all_posts)} posts salvos em {output_file}")
        return all_posts

if __name__ == "__main__":
    scraper = LinkedInContentScraper()
    # Executamos o scraper para 2 páginas para validação inicial
    scraper.run(max_pages=2)
