terraform {
  required_version = ">= 1.5.0"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 3.100"
    }
  }
}

provider "azurerm" {
  features {}
}

variable "resource_group_name" {
  description = "Resource group that hosts the VisitorGateMan12-63981 database."
  type        = string
}

variable "location" {
  description = "Primary Azure region for the Cosmos DB (MongoDB API) account."
  type        = string
}

variable "paired_location" {
  description = "Azure paired region (must differ from location). Holds a replica so continuous backups are retained outside the primary region."
  type        = string

  validation {
    condition     = length(var.paired_location) > 0
    error_message = "paired_location must be set to a region different from the primary location."
  }
}

# Cosmos DB for MongoDB — backing store for the GateFlow backend (MONGODB_URI).
resource "azurerm_cosmosdb_account" "mongo" {
  name                = "cosmosmongo-visitorgateman12-63981"
  location            = var.location
  resource_group_name = var.resource_group_name
  offer_type          = "Standard"
  kind                = "MongoDB"

  mongo_server_version = "4.2"

  capabilities {
    name = "EnableMongo"
  }

  consistency_policy {
    consistency_level = "Session"
  }

  # Primary (write) region.
  geo_location {
    location          = var.location
    failover_priority = 0
  }

  # Paired region: backups for continuous mode are kept in every region of the
  # account, so this guarantees a copy outside the primary region.
  geo_location {
    location          = var.paired_location
    failover_priority = 1
  }

  # Automated continuous backup with point-in-time restore (PITR),
  # 30-day retention window.
  backup {
    type = "Continuous"
    tier = "Continuous30Days"
  }

  lifecycle {
    precondition {
      condition     = var.paired_location != var.location
      error_message = "paired_location must be a different region from location so backups are stored outside the primary region."
    }
    prevent_destroy = true
  }
}

resource "azurerm_cosmosdb_mongo_database" "visitor_gate_db" {
  name                = "visitor_gate_db"
  resource_group_name = var.resource_group_name
  account_name        = azurerm_cosmosdb_account.mongo.name
}

output "cosmosdb_account_name" {
  value = azurerm_cosmosdb_account.mongo.name
}

output "cosmosdb_backup_policy" {
  value = "Continuous (PITR), 30-day retention, regions: ${var.location} + ${var.paired_location}"
}
