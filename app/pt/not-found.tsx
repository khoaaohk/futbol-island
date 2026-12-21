import type {Metadata} from 'next';
import styles from '../(site)/site.module.css';
/** A pt-BR page that does not exist (yet): inside the pt layout, noindex, ways back (pt-BR pilot, Dec 21 2026). */
export const metadata:Metadata={title:'Página não encontrada | Futbol Island',robots:{index:false,follow:true}};
export default function PtNotFound(){
 return <header className={styles.intro}>
  <h1 className={styles.title}>Este campo está vazio</h1>
  <p className={styles.lead}>Não encontramos essa página. Pode ser que ela ainda não exista em português, ou que o endereço tenha um erro.</p>
  <p><a className={styles.cta} href="/play">Jogue grátis</a></p>
  <p className={styles.caption}><a href="/pt/learn/soccer-positions">Posições do futebol</a> · <a href="/" hrefLang="en">English home</a></p>
 </header>;
}
