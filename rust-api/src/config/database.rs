use mongodb::{
    Client, Collection, Database,
    bson::{Document, doc},
    options::ClientOptions,
};

use std::env;
use std::time::Duration;

#[derive(Clone)]
pub struct DatabaseState {
    pub client: Client,
    pub database: Database,
}

impl DatabaseState {
    pub fn transactions(&self) -> Collection<Document> {
        self.database.collection("transactions")
    }
}

pub async fn connect_database() -> Result<DatabaseState, Box<dyn std::error::Error>> {
    let uri = env::var("MONGODB_URI").unwrap_or_else(|_| String::from("mongodb://user:secret@127.0.0.1:27017/?authSource=admin"));

    let database_name =
        env::var("MONGODB_DATABASE").unwrap_or_else(|_| String::from("pos_benchmark_rust"));

    if database_name != "pos_benchmark_rust" {
        return Err("Invalid benchmark database name".into());
    }

    let max_pool_size: u32 = env::var("MONGODB_MAX_POOL_SIZE")
        .unwrap_or_else(|_| String::from("100"))
        .parse()?;

    let mut options = ClientOptions::parse(&uri).await?;

    options.max_pool_size = Some(max_pool_size);
    options.min_pool_size = Some(0);
    options.max_connecting = Some(2);

    options.connect_timeout = Some(Duration::from_secs(10));

    options.server_selection_timeout = Some(Duration::from_secs(10));

    options.retry_reads = Some(false);
    options.retry_writes = Some(false);

    let client = Client::with_options(options)?;

    let database = client.database(&database_name);

    database.run_command(doc! { "ping": 1 }).await?;

    println!("MongoDB connected");
    println!("Database: {}", database_name);
    println!("Max pool size: {}", max_pool_size);

    Ok(DatabaseState { client, database })
}
